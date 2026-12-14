import { OrderModel } from '../../models/Order.model';
import { InvoiceModel } from '../../models/Invoice.model';
import { AuthScope } from '@rms/types';
import { OrderStatus, InvoiceStatus, Permissions, SocketEvents } from '@rms/constants';
import { AppError } from '../../utils/errors';
import { AuditService } from '../../services/audit.service';
import { emitToBranchRoom } from '../../realtime/socket';
import { env } from '../../config/env';
import { OrderService } from './order.service';

export type ApplyDiscountInput =
  | { type: 'percent'; value: number; reason: string }
  | { type: 'flat'; value: number; reason: string };

/** Orders are discountable until they are billed (an invoice is an immutable snapshot). */
const DISCOUNTABLE: OrderStatus[] = [
  OrderStatus.PLACED,
  OrderStatus.PREPARING,
  OrderStatus.READY,
  OrderStatus.SERVED,
];

const ACTIVE_INVOICE: InvoiceStatus[] = [
  InvoiceStatus.PENDING,
  InvoiceStatus.PARTIALLY_PAID,
  InvoiceStatus.PAID,
];

interface Totals {
  taxTotal: number;
  serviceCharge: number;
  discountTotal: number;
  grandTotal: number;
}

/**
 * Discount rules
 * --------------
 * - The discount comes off the subtotal. Tax and service charge are scaled by the same ratio
 *   (a discount reduces the taxable value), always recomputed from the stored pre-discount base,
 *   so replacing or removing a discount never drifts.
 *   grandTotal = subtotal - discount + tax' + serviceCharge'   (== subtotal + tax' + svc' - discountTotal)
 * - Above DISCOUNT_APPROVAL_THRESHOLD_PERCENT of the subtotal the caller must also hold
 *   `orders.discount.approve`; the approver is recorded.
 * - Not allowed once an active invoice exists. Void the invoice first.
 */
export class OrderDiscountService {
  public static async apply(orderId: string, dto: ApplyDiscountInput, scope: AuthScope) {
    const order = await this.loadDiscountable(orderId, scope);
    const subtotal = order.subtotal as number;

    const amount = dto.type === 'percent' ? Math.round((subtotal * dto.value) / 100) : dto.value;
    if (!Number.isInteger(amount) || amount < 1) {
      throw new AppError('Discount works out to less than 1 paise', 400, 'INVALID_DISCOUNT');
    }
    if (amount > subtotal) {
      throw new AppError('Discount cannot exceed the order subtotal', 400, 'DISCOUNT_EXCEEDS_SUBTOTAL');
    }

    // Approval gate
    const percentOfSubtotal = (amount / subtotal) * 100;
    const canApprove = scope.permissions.includes(Permissions.ORDERS_DISCOUNT_APPROVE);
    const needsApproval = percentOfSubtotal > env.DISCOUNT_APPROVAL_THRESHOLD_PERCENT;
    if (needsApproval && !canApprove) {
      throw new AppError(
        `Discounts above ${env.DISCOUNT_APPROVAL_THRESHOLD_PERCENT}% need manager approval`,
        403,
        'DISCOUNT_APPROVAL_REQUIRED'
      );
    }

    const baseTax = order.discount ? order.discount.baseTaxTotal : order.taxTotal;
    const baseSvc = order.discount ? order.discount.baseServiceCharge : order.serviceCharge || 0;
    const ratio = (subtotal - amount) / subtotal;
    const taxTotal = Math.round(baseTax * ratio);
    const serviceCharge = Math.round(baseSvc * ratio);
    const next: Totals = {
      taxTotal,
      serviceCharge,
      discountTotal: amount,
      grandTotal: subtotal - amount + taxTotal + serviceCharge,
    };

    const before = this.snapshot(order);
    const discountDoc = {
      type: dto.type,
      value: dto.value,
      amount,
      reason: dto.reason.trim(),
      appliedBy: scope.userId,
      appliedAt: new Date(),
      ...(needsApproval ? { approvedBy: scope.userId } : {}),
      baseTaxTotal: baseTax,
      baseServiceCharge: baseSvc,
    };

    const updated = await this.commit(order, { ...next, discount: discountDoc }, scope);
    await this.auditOrRevert(order, updated, scope, {
      action: 'order.discount.apply',
      before,
      after: { ...next, discount: { type: dto.type, value: dto.value, amount } },
      reason: dto.reason.trim(),
    });
    return this.publish(updated, scope);
  }

  public static async remove(orderId: string, dto: { reason: string }, scope: AuthScope) {
    const order = await this.loadDiscountable(orderId, scope);
    if (!order.discount) {
      throw new AppError('This order has no discount to remove', 409, 'NO_DISCOUNT');
    }

    const next: Totals = {
      taxTotal: order.discount.baseTaxTotal,
      serviceCharge: order.discount.baseServiceCharge,
      discountTotal: 0,
      grandTotal: order.subtotal + order.discount.baseTaxTotal + order.discount.baseServiceCharge,
    };
    const before = this.snapshot(order);
    const updated = await this.commit(order, { ...next, discount: null }, scope);
    await this.auditOrRevert(order, updated, scope, {
      action: 'order.discount.remove',
      before,
      after: next,
      reason: dto.reason.trim(),
    });
    return this.publish(updated, scope);
  }

  /* ----------------------------- internals ----------------------------- */

  private static async loadDiscountable(orderId: string, scope: AuthScope) {
    const order = await OrderModel.findOne({
      _id: orderId,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

    if (!DISCOUNTABLE.includes(order.status)) {
      throw new AppError(
        `Cannot change the discount on an order in '${order.status}' status`,
        409,
        'INVALID_ORDER_STATE'
      );
    }
    await this.assertNotInvoiced(order._id, scope);
    return order;
  }

  private static async assertNotInvoiced(orderId: unknown, scope: AuthScope) {
    const invoice = await InvoiceModel.findOne({
      orderId,
      businessId: scope.businessId,
      status: { $in: ACTIVE_INVOICE },
    }).select('_id');
    if (invoice) {
      throw new AppError(
        'This order is already invoiced. Void the invoice before changing the discount.',
        409,
        'ORDER_ALREADY_INVOICED'
      );
    }
  }

  private static snapshot(order: any): Totals & { discount?: unknown } {
    return {
      taxTotal: order.taxTotal,
      serviceCharge: order.serviceCharge || 0,
      discountTotal: order.discountTotal || 0,
      grandTotal: order.grandTotal,
      ...(order.discount
        ? { discount: { type: order.discount.type, value: order.discount.value, amount: order.discount.amount } }
        : {}),
    };
  }

  /**
   * Compare-and-set: only writes if the order still has the totals we computed from, so two
   * concurrent edits cannot silently overwrite each other. After writing, re-check for an invoice
   * created by a concurrent checkout; if one appeared, roll back (the invoice already snapshotted
   * the old totals).
   */
  private static async commit(order: any, patch: Totals & { discount: unknown | null }, scope: AuthScope) {
    const { discount, ...totals } = patch;
    const update: Record<string, unknown> = discount
      ? { $set: { ...totals, discount } }
      : { $set: totals, $unset: { discount: '' } };

    const updated = await OrderModel.findOneAndUpdate(
      {
        _id: order._id,
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
        status: { $in: DISCOUNTABLE },
        grandTotal: order.grandTotal,
        discountTotal: order.discountTotal || 0,
      },
      update,
      { new: true }
    );
    if (!updated) {
      throw new AppError(
        'The order changed while applying the discount. Reload and try again.',
        409,
        'ORDER_CONFLICT'
      );
    }

    const racedInvoice = await InvoiceModel.findOne({
      orderId: order._id,
      businessId: scope.businessId,
      status: { $in: ACTIVE_INVOICE },
    }).select('_id');
    if (racedInvoice) {
      await this.revert(order, scope);
      throw new AppError(
        'This order was invoiced while the discount was being applied. No discount was saved.',
        409,
        'ORDER_ALREADY_INVOICED'
      );
    }
    return updated;
  }

  private static async revert(original: any, scope: AuthScope) {
    const restore: Record<string, unknown> = {
      $set: {
        taxTotal: original.taxTotal,
        serviceCharge: original.serviceCharge || 0,
        discountTotal: original.discountTotal || 0,
        grandTotal: original.grandTotal,
        ...(original.discount ? { discount: original.discount.toObject?.() ?? original.discount } : {}),
      },
      ...(original.discount ? {} : { $unset: { discount: '' } }),
    };
    await OrderModel.updateOne({ _id: original._id, businessId: scope.businessId }, restore);
  }

  /** Money-affecting change: the audit row is mandatory. If it cannot be written, undo the change. */
  private static async auditOrRevert(
    original: any,
    updated: any,
    scope: AuthScope,
    entry: { action: string; before: unknown; after: unknown; reason: string }
  ) {
    try {
      await AuditService.logAction({
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
        actorId: scope.userId,
        action: entry.action,
        entityType: 'order',
        entityId: updated._id.toString(),
        before: entry.before,
        after: entry.after,
        reason: entry.reason,
        throwOnError: true,
      });
    } catch (err) {
      await this.revert(original, scope);
      throw err;
    }
  }

  private static publish(updated: any, scope: AuthScope) {
    const formatted = OrderService.formatOrder(updated);
    emitToBranchRoom(scope.businessId, scope.activeBranchId, 'waiters', SocketEvents.ORDER_UPDATED, formatted);
    emitToBranchRoom(scope.businessId, scope.activeBranchId, 'kitchen', SocketEvents.ORDER_UPDATED, formatted);
    return formatted;
  }
}
