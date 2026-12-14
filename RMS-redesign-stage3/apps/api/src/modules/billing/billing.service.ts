import crypto from 'crypto';
import mongoose from 'mongoose';
import { InvoiceModel } from '../../models/Invoice.model';
import { PaymentModel } from '../../models/Payment.model';
import { RefundModel } from '../../models/Refund.model';
import { OrderModel } from '../../models/Order.model';
import { TableModel } from '../../models/Table.model';
import { BranchModel } from '../../models/Branch.model';
import { AuditLogModel } from '../../models/AuditLog.model';
import { AuthScope } from '@rms/types';
import {
  InvoiceStatus,
  PaymentStatus,
  OrderStatus,
  TableStatus,
  SocketEvents,
} from '@rms/constants';
import { AppError } from '../../utils/errors';
import { emitToBranchRoom } from '../../realtime/socket';
import { runWithOptionalTransaction } from '../../utils/transaction';
import { escapeRegex } from '../../utils/regex';

export interface CheckoutInput {
  customerName?: string;
  customerPhone?: string;
  idempotencyKey?: string;
}

export interface RecordPaymentInput {
  method: any;
  amount: number; // Integer paise
  reference?: string;
  idempotencyKey?: string;
}

export interface RefundPaymentInput {
  paymentId: string;
  amount: number; // Integer paise
  reason: string;
  idempotencyKey?: string;
}

export interface ListInvoicesQuery {
  page?: number;
  limit?: number;
  status?: InvoiceStatus;
  orderId?: string;
  search?: string;
}

export class BillingService {
  /**
   * POST /orders/:id/checkout (FR-BILL-01, Rule #1, Rule #5, Rule #10)
   * Converts an active order into an invoice with immutable line snapshots
   */
  public static async checkoutOrder(
    orderId: string,
    input: CheckoutInput,
    scope: AuthScope
  ) {
    const idempotencyKey = input.idempotencyKey?.trim() || undefined;

    // 1. Check idempotency first (Rule #10)
    if (idempotencyKey) {
      const existing = await InvoiceModel.findOne({
        businessId: scope.businessId,
        idempotencyKey,
      });
      if (existing) {
        return this.formatInvoice(existing);
      }
    }

    // 2. Fetch order scoped to tenant
    const order = await OrderModel.findOne({
      _id: orderId,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!order) {
      throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    }

    const BILLABLE_ORDER_STATES: OrderStatus[] = [
      OrderStatus.PLACED,
      OrderStatus.PREPARING,
      OrderStatus.READY,
      OrderStatus.SERVED,
    ];
    if (!BILLABLE_ORDER_STATES.includes(order.status)) {
      throw new AppError(
        `Cannot checkout an order in '${order.status}' status`,
        409,
        order.status === OrderStatus.CANCELLED ? 'ORDER_CANCELLED' : 'INVALID_ORDER_STATE'
      );
    }

    // Check if order already has an active invoice
    const existingForOrder = await InvoiceModel.findOne({
      orderId: order._id,
      businessId: scope.businessId,
      status: { $in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.PAID] },
    });

    if (existingForOrder) {
      return this.formatInvoice(existingForOrder);
    }

    // Fetch branch for code
    const branch = await BranchModel.findById(scope.activeBranchId);
    const branchCode = branch?.code || 'BR';
    const invoiceNumber = `INV-${branchCode}-${Date.now().toString().slice(-6)}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    // Build immutable line snapshots (Rule #5)
    const items = order.items.map((item: any) => {
      const modTotal = (item.modifiers || []).reduce((acc: number, m: any) => acc + (m.priceInPaise || 0), 0);
      const lineSubtotal = (item.priceSnapshot + modTotal) * item.quantity;
      const lineTax = Math.round((lineSubtotal * (item.taxRateSnapshot || 0)) / 100);
      const lineTotal = lineSubtotal + lineTax;

      return {
        menuItemId: item.menuItemId.toString(),
        nameSnapshot: item.nameSnapshot,
        priceSnapshot: item.priceSnapshot,
        taxRateSnapshot: item.taxRateSnapshot,
        quantity: item.quantity,
        modifiers: item.modifiers || [],
        lineSubtotal,
        lineTax,
        lineTotal,
      };
    });

    // Authoritative totals from order (Rule #1, Rule #3)
    const invoicePayload: Record<string, unknown> = {
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
      orderId: order._id,
      invoiceNumber,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      items,
      subtotal: order.subtotal,
      taxTotal: order.taxTotal,
      serviceCharge: order.serviceCharge || 0,
      discountTotal: order.discountTotal || 0,
      grandTotal: order.grandTotal,
      paidAmount: 0,
      status: InvoiceStatus.PENDING,
      issuedAt: new Date(),
      createdBy: scope.userId,
    };
    if (idempotencyKey) {
      invoicePayload.idempotencyKey = idempotencyKey;
    }

    let invoice: any;
    try {
      invoice = await InvoiceModel.create(invoicePayload);
    } catch (err: any) {
      if (err?.code === 11000 && idempotencyKey) {
        const dup = await InvoiceModel.findOne({
          businessId: scope.businessId,
          idempotencyKey,
        });
        if (dup) return this.formatInvoice(dup);
      }
      throw err;
    }

    // If order is attached to a table, mark table BILL_REQUESTED
    if (order.tableId) {
      await TableModel.findOneAndUpdate(
        { _id: order.tableId, businessId: scope.businessId, status: TableStatus.OCCUPIED },
        { status: TableStatus.BILL_REQUESTED }
      );

      emitToBranchRoom(
        scope.businessId,
        scope.activeBranchId,
        'floor',
        SocketEvents.TABLE_STATUS_CHANGED,
        {
          tableId: order.tableId.toString(),
          status: TableStatus.BILL_REQUESTED,
        }
      );
    }

    const formatted = this.formatInvoice(invoice);

    // Emit realtime event
    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'waiters',
      SocketEvents.INVOICE_CREATED,
      formatted
    );

    return formatted;
  }

  /**
   * POST /invoices/:id/payments (FR-BILL-02, Rule #1, Rule #3, Rule #4, Rule #10, Gate 2)
   * Records manual payment (cash, card, upi), supports partial & split settlement
   */
  public static async recordPayment(
    invoiceId: string,
    input: RecordPaymentInput,
    scope: AuthScope
  ) {
    const idempotencyKey = input.idempotencyKey?.trim() || undefined;

    // 1. Check idempotency (Rule #10)
    if (idempotencyKey) {
      const existing = await PaymentModel.findOne({
        businessId: scope.businessId,
        idempotencyKey,
      });
      if (existing) {
        return this.formatPayment(existing);
      }
    }

    // 2. Fetch invoice scoped to tenant
    const invoice = await InvoiceModel.findOne({
      _id: invoiceId,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!invoice) {
      throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');
    }

    // Settled invoices are immutable (Rule #4, FR-BILL-05)
    if (invoice.status === InvoiceStatus.PAID) {
      throw new AppError(
        'Invoice is already fully settled and immutable',
        409,
        'INVOICE_ALREADY_SETTLED'
      );
    }

    if (invoice.status === InvoiceStatus.VOIDED || invoice.status === InvoiceStatus.REFUNDED) {
      throw new AppError(
        `Cannot record payment on a ${invoice.status} invoice`,
        409,
        'INVOICE_INACTIVE'
      );
    }

    // Authoritative balance validation (Rule #1, Rule #3)
    const remainingBalance = invoice.grandTotal - invoice.paidAmount;
    if (input.amount > remainingBalance) {
      throw new AppError(
        `Payment amount (${input.amount} paise) exceeds remaining balance (${remainingBalance} paise)`,
        400,
        'PAYMENT_EXCEEDS_BALANCE'
      );
    }

    const isLiveDb = mongoose.connection.readyState === 1;
    let updatedInvoice: any = invoice;
    let payment: any;

    if (isLiveDb) {
      const result = await runWithOptionalTransaction(async (session) => {
        const atomicInvoice = await InvoiceModel.findOneAndUpdate(
          {
            _id: invoiceId,
            businessId: scope.businessId,
            branchId: scope.activeBranchId,
            status: { $in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIALLY_PAID] },
            $expr: { $lte: [{ $add: ['$paidAmount', input.amount] }, '$grandTotal'] },
          },
          [
            {
              $set: {
                paidAmount: { $add: ['$paidAmount', input.amount] },
                status: {
                  $cond: [
                    { $gte: [{ $add: ['$paidAmount', input.amount] }, '$grandTotal'] },
                    InvoiceStatus.PAID,
                    InvoiceStatus.PARTIALLY_PAID,
                  ],
                },
                settledAt: {
                  $cond: [
                    { $gte: [{ $add: ['$paidAmount', input.amount] }, '$grandTotal'] },
                    new Date(),
                    '$settledAt',
                  ],
                },
              },
            },
          ],
          { new: true, ...(session ? { session } : {}) }
        );

        if (!atomicInvoice) {
          const latest = await InvoiceModel.findOne({
            _id: invoiceId,
            businessId: scope.businessId,
            branchId: scope.activeBranchId,
          });
          if (!latest) throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');
          if (latest.status === InvoiceStatus.PAID) {
            throw new AppError('Invoice is already fully settled and immutable', 409, 'INVOICE_ALREADY_SETTLED');
          }
          if (latest.status === InvoiceStatus.VOIDED || latest.status === InvoiceStatus.REFUNDED) {
            throw new AppError(`Cannot record payment on a ${latest.status} invoice`, 409, 'INVOICE_INACTIVE');
          }
          const latestRemaining = Math.max(0, latest.grandTotal - latest.paidAmount);
          throw new AppError(
            `Payment amount (${input.amount} paise) exceeds remaining balance (${latestRemaining} paise)`,
            400,
            'PAYMENT_EXCEEDS_BALANCE'
          );
        }

        const paymentPayload: Record<string, unknown> = {
          businessId: scope.businessId,
          branchId: scope.activeBranchId,
          invoiceId: atomicInvoice._id,
          orderId: atomicInvoice.orderId,
          method: input.method,
          amount: input.amount,
          status: PaymentStatus.SETTLED,
          reference: input.reference,
          recordedBy: scope.userId,
        };
        if (idempotencyKey) {
          paymentPayload.idempotencyKey = idempotencyKey;
        }

        try {
          const created = session
            ? (await PaymentModel.create([paymentPayload], { session }))[0]
            : await PaymentModel.create(paymentPayload);
          return { atomicInvoice, created, wasDuplicate: false };
        } catch (err: any) {
          if (err?.code === 11000 && idempotencyKey) {
            // Rollback invoice balance delta if duplicate idempotencyKey lost race on standalone mongod
            await InvoiceModel.updateOne(
              { _id: invoiceId, businessId: scope.businessId },
              [
                {
                  $set: {
                    paidAmount: { $max: [0, { $subtract: ['$paidAmount', input.amount] }] },
                    status: {
                      $cond: [
                        { $lte: [{ $subtract: ['$paidAmount', input.amount] }, 0] },
                        InvoiceStatus.PENDING,
                        InvoiceStatus.PARTIALLY_PAID,
                      ],
                    },
                  },
                },
              ]
            );
            const existingDup = await PaymentModel.findOne({ businessId: scope.businessId, idempotencyKey });
            if (existingDup) {
              return { atomicInvoice, created: existingDup, wasDuplicate: true };
            }
          }
          throw err;
        }
      });

      if (result.wasDuplicate) {
        return this.formatPayment(result.created);
      }
      updatedInvoice = result.atomicInvoice;
      payment = result.created;
    } else {
      const paymentPayload: Record<string, unknown> = {
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
        invoiceId: invoice._id,
        orderId: invoice.orderId,
        method: input.method,
        amount: input.amount,
        status: PaymentStatus.SETTLED,
        reference: input.reference,
        recordedBy: scope.userId,
      };
      if (idempotencyKey) {
        paymentPayload.idempotencyKey = idempotencyKey;
      }
      payment = await PaymentModel.create(paymentPayload);

      // Increment paid amount
      invoice.paidAmount += input.amount;
      const isFullyPaidMock = invoice.paidAmount >= invoice.grandTotal;
      if (isFullyPaidMock) {
        invoice.status = InvoiceStatus.PAID;
        invoice.settledAt = new Date();
      } else {
        invoice.status = InvoiceStatus.PARTIALLY_PAID;
      }
      await invoice.save();
    }

    const isFullyPaid = updatedInvoice.paidAmount >= updatedInvoice.grandTotal;

    if (isFullyPaid) {
      // Parent Order Full Settlement (Gate 2 Workflow)
      const order = await OrderModel.findOne({
        _id: updatedInvoice.orderId,
        businessId: scope.businessId,
      });

      if (order && order.status !== OrderStatus.CLOSED) {
        order.status = OrderStatus.CLOSED;
        await order.save();

        emitToBranchRoom(
          scope.businessId,
          scope.activeBranchId,
          'waiters',
          SocketEvents.ORDER_UPDATED,
          {
            id: order._id.toString(),
            orderNumber: order.orderNumber,
            status: OrderStatus.CLOSED,
          }
        );

        // Free table if associated
        if (order.tableId) {
          await TableModel.findOneAndUpdate(
            { _id: order.tableId, businessId: scope.businessId },
            { status: TableStatus.FREE }
          );

          emitToBranchRoom(
            scope.businessId,
            scope.activeBranchId,
            'floor',
            SocketEvents.TABLE_STATUS_CHANGED,
            {
              tableId: order.tableId.toString(),
              status: TableStatus.FREE,
            }
          );
        }
      }
    }

    const formattedPayment = this.formatPayment(payment);

    // Emit realtime event
    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'waiters',
      isFullyPaid ? SocketEvents.PAYMENT_SETTLED : SocketEvents.PAYMENT_RECORDED,
      {
        payment: formattedPayment,
        invoiceId: updatedInvoice._id.toString(),
        isFullyPaid,
        paidAmount: updatedInvoice.paidAmount,
        remainingBalance: Math.max(0, updatedInvoice.grandTotal - updatedInvoice.paidAmount),
      }
    );

    return formattedPayment;
  }

  /**
   * POST /invoices/:id/refunds (FR-BILL-06, Rule #4, Rule #8)
   * Counter-entry refund referencing original payment with required audit reason & cumulative cap
   */
  public static async refundPayment(
    invoiceId: string,
    input: RefundPaymentInput,
    scope: AuthScope
  ) {
    const idempotencyKey = input.idempotencyKey?.trim() || undefined;
    const isLiveDb = mongoose.connection.readyState === 1;

    if (idempotencyKey && isLiveDb) {
      const existing = await RefundModel.findOne({
        businessId: scope.businessId,
        idempotencyKey,
      });
      if (existing) {
        return {
          id: existing._id.toString(),
          invoiceId: existing.invoiceId.toString(),
          paymentId: existing.paymentId.toString(),
          amount: existing.amount,
          reason: existing.reason,
          createdAt: existing.createdAt,
        };
      }
    }

    const invoice = await InvoiceModel.findOne({
      _id: invoiceId,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!invoice) {
      throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');
    }

    if (invoice.status === InvoiceStatus.VOIDED) {
      throw new AppError('Cannot refund a voided invoice', 409, 'INVOICE_INACTIVE');
    }

    const payment = await PaymentModel.findOne({
      _id: input.paymentId,
      invoiceId: invoice._id,
      businessId: scope.businessId,
    });

    if (!payment) {
      throw new AppError('Original payment record not found', 404, 'PAYMENT_NOT_FOUND');
    }

    if (input.amount > payment.amount) {
      throw new AppError('Refund amount cannot exceed payment amount', 400, 'INVALID_REFUND_AMOUNT');
    }

    if (input.amount > invoice.paidAmount) {
      throw new AppError('Refund amount exceeds remaining paid balance on invoice', 400, 'REFUND_EXCEEDS_INVOICE_PAID');
    }

    const refundPayload: Record<string, unknown> = {
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
      invoiceId: invoice._id,
      paymentId: payment._id,
      amount: input.amount,
      reason: input.reason,
      approvedBy: scope.userId,
    };
    if (idempotencyKey) {
      refundPayload.idempotencyKey = idempotencyKey;
    }

    let refund: any;
    const preRefundStatus = invoice.status;
    const preRefundPaidAmount = invoice.paidAmount;

    if (isLiveDb) {
      try {
        refund = await runWithOptionalTransaction(async (session) => {
          const agg = RefundModel.aggregate([
            {
              $match: {
                businessId: new mongoose.Types.ObjectId(scope.businessId),
                paymentId: new mongoose.Types.ObjectId(payment._id),
              },
            },
            { $group: { _id: null, totalRefunded: { $sum: '$amount' } } },
          ]);
          if (session) {
            agg.session(session);
          }
          const priorRefunds = await agg;
          const alreadyRefunded = priorRefunds[0]?.totalRefunded || 0;
          if (alreadyRefunded + input.amount > payment.amount) {
            throw new AppError(
              `Cumulative refund (${alreadyRefunded + input.amount} paise) exceeds original payment (${payment.amount} paise)`,
              400,
              'REFUND_EXCEEDS_PAYMENT'
            );
          }

          // Atomically claim refund capacity on the Payment document
          const updatedPayment = await PaymentModel.findOneAndUpdate(
            {
              _id: payment._id,
              businessId: scope.businessId,
              $expr: {
                $lte: [
                  {
                    $add: [
                      { $max: [alreadyRefunded, { $ifNull: ['$refundedAmount', 0] }] },
                      input.amount,
                    ],
                  },
                  '$amount',
                ],
              },
            },
            [
              {
                $set: {
                  refundedAmount: {
                    $add: [
                      { $max: [alreadyRefunded, { $ifNull: ['$refundedAmount', 0] }] },
                      input.amount,
                    ],
                  },
                },
              },
            ],
            { new: true, ...(session ? { session } : {}) }
          );

          if (!updatedPayment) {
            if (idempotencyKey) {
              for (let attempt = 0; attempt < 8; attempt++) {
                const dup = await RefundModel.findOne({ businessId: scope.businessId, idempotencyKey });
                if (dup) return dup;
                await new Promise((resolve) => setTimeout(resolve, 25));
              }
            }
            throw new AppError(
              'Cumulative refund exceeds original payment amount due to concurrent update',
              409,
              'REFUND_EXCEEDS_PAYMENT'
            );
          }

          const rollbackPayment = async () => {
            if (session) return;
            await PaymentModel.updateOne(
              { _id: payment._id, businessId: scope.businessId },
              [
                {
                  $set: {
                    refundedAmount: {
                      $max: [0, { $subtract: [{ $ifNull: ['$refundedAmount', 0] }, input.amount] }],
                    },
                  },
                },
              ]
            ).catch(() => {});
          };

          // Atomic balance guard on invoice
          const updatedInvoice = await InvoiceModel.findOneAndUpdate(
            {
              _id: invoice._id,
              businessId: scope.businessId,
              branchId: scope.activeBranchId,
              paidAmount: { $gte: input.amount },
            },
            [
              {
                $set: {
                  paidAmount: { $subtract: ['$paidAmount', input.amount] },
                  status: {
                    $cond: [
                      { $lte: [{ $subtract: ['$paidAmount', input.amount] }, 0] },
                      InvoiceStatus.REFUNDED,
                      InvoiceStatus.PARTIALLY_PAID,
                    ],
                  },
                },
              },
            ],
            { new: true, ...(session ? { session } : {}) }
          );

          if (!updatedInvoice) {
            await rollbackPayment();
            if (idempotencyKey) {
              for (let attempt = 0; attempt < 8; attempt++) {
                const dup = await RefundModel.findOne({ businessId: scope.businessId, idempotencyKey });
                if (dup) return dup;
                await new Promise((resolve) => setTimeout(resolve, 25));
              }
            }
            throw new AppError(
              'Refund exceeds available paid balance due to concurrent update',
              409,
              'REFUND_CONFLICT'
            );
          }

          const rollbackInvoice = async () => {
            if (session) return;
            await InvoiceModel.updateOne(
              { _id: invoice._id, businessId: scope.businessId },
              [
                {
                  $set: {
                    paidAmount: { $add: ['$paidAmount', input.amount] },
                    status: {
                      $cond: [
                        { $gte: [{ $add: ['$paidAmount', input.amount] }, '$grandTotal'] },
                        InvoiceStatus.PAID,
                        InvoiceStatus.PARTIALLY_PAID,
                      ],
                    },
                  },
                },
              ]
            ).catch(() => {});
          };

          let createdRefund: any;
          try {
            createdRefund = session
              ? (await RefundModel.create([refundPayload], { session }))[0]
              : await RefundModel.create(refundPayload);
          } catch (createErr) {
            await rollbackInvoice();
            await rollbackPayment();
            throw createErr;
          }

          const auditDoc = {
            businessId: scope.businessId,
            branchId: scope.activeBranchId,
            actorId: scope.userId,
            action: 'PAYMENT_REFUND',
            entityType: 'Payment',
            entityId: payment._id,
            before: { paidAmount: updatedInvoice.paidAmount + input.amount, status: preRefundStatus },
            after: {
              refundedAmount: input.amount,
              remainingPaid: updatedInvoice.paidAmount,
              status: updatedInvoice.status,
            },
            reason: input.reason,
          };

          try {
            if (session) {
              await AuditLogModel.create([auditDoc], { session });
            } else {
              await AuditLogModel.create(auditDoc);
            }
          } catch (auditErr) {
            if (!session) {
              await RefundModel.deleteOne({ _id: createdRefund._id }).catch(() => {});
              await rollbackInvoice();
              await rollbackPayment();
            }
            throw auditErr;
          }

          return createdRefund;
        });
      } catch (err: any) {
        if (err?.code === 11000 && idempotencyKey) {
          const dup = await RefundModel.findOne({ businessId: scope.businessId, idempotencyKey });
          if (dup) {
            return {
              id: dup._id.toString(),
              invoiceId: dup.invoiceId.toString(),
              paymentId: dup.paymentId.toString(),
              amount: dup.amount,
              reason: dup.reason,
              createdAt: dup.createdAt,
            };
          }
        }
        throw err;
      }
    } else {
      invoice.paidAmount = Math.max(0, preRefundPaidAmount - input.amount);
      if (invoice.paidAmount === 0) {
        invoice.status = InvoiceStatus.REFUNDED;
      } else {
        invoice.status = InvoiceStatus.PARTIALLY_PAID;
      }
      await invoice.save();

      refund = await RefundModel.create(refundPayload);

      await AuditLogModel.create({
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
        actorId: scope.userId,
        action: 'PAYMENT_REFUND',
        entityType: 'Payment',
        entityId: payment._id,
        before: { paidAmount: preRefundPaidAmount, status: preRefundStatus },
        after: {
          refundedAmount: input.amount,
          remainingPaid: invoice.paidAmount,
          status: invoice.status,
        },
        reason: input.reason,
      });
    }

    return {
      id: refund._id.toString(),
      invoiceId: invoice._id.toString(),
      paymentId: payment._id.toString(),
      amount: refund.amount,
      reason: refund.reason,
      createdAt: refund.createdAt,
    };
  }

  /**
   * List Invoices (Rule #12 - Paginated & Indexed Filters)
   */
  public static async listInvoices(scope: AuthScope, query: ListInvoicesQuery) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const skip = (page - 1) * limit;

    const filter: any = {
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    };

    if (query.status) {
      filter.status = query.status;
    }

    if (query.orderId) {
      filter.orderId = query.orderId;
    }

    if (query.search) {
      const safeSearch = escapeRegex(query.search.trim());
      filter.$or = [
        { invoiceNumber: { $regex: safeSearch, $options: 'i' } },
        { customerName: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const [invoices, total] = await Promise.all([
      InvoiceModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      InvoiceModel.countDocuments(filter),
    ]);

    return {
      invoices: invoices.map((inv) => this.formatInvoice(inv)),
      meta: { page, limit, total },
    };
  }

  /**
   * Get single Invoice by ID with payment history
   */
  public static async getInvoiceById(id: string, scope: AuthScope) {
    const invoice = await InvoiceModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!invoice) {
      throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');
    }

    const [payments, refunds] = await Promise.all([
      PaymentModel.find({ invoiceId: invoice._id, businessId: scope.businessId }).sort({ createdAt: 1 }),
      RefundModel.find({ invoiceId: invoice._id, businessId: scope.businessId }).sort({ createdAt: 1 }),
    ]);

    return {
      ...this.formatInvoice(invoice),
      payments: payments.map((p) => this.formatPayment(p)),
      refunds: refunds.map((r) => ({
        id: r._id.toString(),
        paymentId: r.paymentId.toString(),
        amount: r.amount,
        reason: r.reason,
        createdAt: r.createdAt,
      })),
    };
  }

  public static formatInvoice(inv: any) {
    return {
      id: inv._id?.toString() || inv.id?.toString() || '',
      orderId: inv.orderId?.toString() || '',
      invoiceNumber: inv.invoiceNumber,
      customerName: inv.customerName,
      customerPhone: inv.customerPhone,
      items: inv.items || [],
      subtotal: inv.subtotal,
      taxTotal: inv.taxTotal,
      serviceCharge: inv.serviceCharge || 0,
      discountTotal: inv.discountTotal || 0,
      grandTotal: inv.grandTotal,
      paidAmount: inv.paidAmount || 0,
      status: inv.status,
      issuedAt: inv.issuedAt,
      settledAt: inv.settledAt,
      ...(inv.voidedAt
        ? { voidedAt: inv.voidedAt, voidedBy: inv.voidedBy?.toString(), voidReason: inv.voidReason }
        : {}),
      idempotencyKey: inv.idempotencyKey,
      createdAt: inv.createdAt,
      updatedAt: inv.updatedAt,
    };
  }

  private static formatPayment(p: any) {
    return {
      id: p._id?.toString() || p.id?.toString() || '',
      invoiceId: p.invoiceId?.toString() || '',
      orderId: p.orderId?.toString() || '',
      method: p.method,
      amount: p.amount,
      status: p.status,
      reference: p.reference,
      idempotencyKey: p.idempotencyKey,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  }
}
