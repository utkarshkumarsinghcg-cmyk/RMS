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
    // 1. Check idempotency first (Rule #10)
    if (input.idempotencyKey) {
      const existing = await InvoiceModel.findOne({
        businessId: scope.businessId,
        idempotencyKey: input.idempotencyKey,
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
    const invoiceNumber = `INV-${branchCode}-${Date.now().toString().slice(-6)}`;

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
    const invoice = await InvoiceModel.create({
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
      idempotencyKey: input.idempotencyKey,
      createdBy: scope.userId,
    });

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
    // 1. Check idempotency (Rule #10)
    if (input.idempotencyKey) {
      const existing = await PaymentModel.findOne({
        businessId: scope.businessId,
        idempotencyKey: input.idempotencyKey,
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

    // Record payment
    const payment = await PaymentModel.create({
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
      invoiceId: invoice._id,
      orderId: invoice.orderId,
      method: input.method,
      amount: input.amount,
      status: PaymentStatus.SETTLED,
      reference: input.reference,
      recordedBy: scope.userId,
      idempotencyKey: input.idempotencyKey,
    });

    // Increment paid amount
    invoice.paidAmount += input.amount;

    const isFullyPaid = invoice.paidAmount >= invoice.grandTotal;

    if (isFullyPaid) {
      invoice.status = InvoiceStatus.PAID;
      invoice.settledAt = new Date();

      // Parent Order Full Settlement (Gate 2 Workflow)
      const order = await OrderModel.findOne({
        _id: invoice.orderId,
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
    } else {
      invoice.status = InvoiceStatus.PARTIALLY_PAID;
    }

    await invoice.save();

    const formattedPayment = this.formatPayment(payment);

    // Emit realtime event
    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'waiters',
      isFullyPaid ? SocketEvents.PAYMENT_SETTLED : SocketEvents.PAYMENT_RECORDED,
      {
        payment: formattedPayment,
        invoiceId: invoice._id.toString(),
        isFullyPaid,
        paidAmount: invoice.paidAmount,
        remainingBalance: Math.max(0, invoice.grandTotal - invoice.paidAmount),
      }
    );

    return formattedPayment;
  }

  /**
   * POST /invoices/:id/refunds (FR-BILL-06, Rule #4, Rule #8)
   * Counter-entry refund referencing original payment with required audit reason
   */
  public static async refundPayment(
    invoiceId: string,
    input: RefundPaymentInput,
    scope: AuthScope
  ) {
    const invoice = await InvoiceModel.findOne({
      _id: invoiceId,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!invoice) {
      throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');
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

    // 1. Create counter-entry refund record (Rule #4)
    const refund = await RefundModel.create({
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
      invoiceId: invoice._id,
      paymentId: payment._id,
      amount: input.amount,
      reason: input.reason,
      approvedBy: scope.userId,
    });

    // 2. Write Audit Log (Rule #8)
    await AuditLogModel.create({
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
      actorId: scope.userId,
      action: 'PAYMENT_REFUND',
      entityType: 'Payment',
      entityId: payment._id,
      before: { paidAmount: invoice.paidAmount, status: invoice.status },
      after: {
        refundedAmount: input.amount,
        remainingPaid: invoice.paidAmount - input.amount,
      },
      reason: input.reason,
    });

    // Adjust invoice
    invoice.paidAmount = Math.max(0, invoice.paidAmount - input.amount);
    if (invoice.paidAmount === 0) {
      invoice.status = InvoiceStatus.REFUNDED;
    } else {
      invoice.status = InvoiceStatus.PARTIALLY_PAID;
    }
    await invoice.save();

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
      filter.$or = [
        { invoiceNumber: { $regex: query.search, $options: 'i' } },
        { customerName: { $regex: query.search, $options: 'i' } },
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

  private static formatInvoice(inv: any) {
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
