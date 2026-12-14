import { InvoiceModel } from '../../models/Invoice.model';
import { AuthScope } from '@rms/types';
import { InvoiceStatus } from '@rms/constants';
import { AppError } from '../../utils/errors';
import { AuditService } from '../../services/audit.service';
import { BillingService } from './billing.service';

/**
 * Void an invoice that has not taken any money.
 *
 * Paid or part-paid invoices are NOT voidable: money already moved, so the ledger rule applies
 * (settled invoices are immutable; correct them with a refund, which is a counter-entry).
 * After a void the order is billable again, so "void then re-bill" is the correction path for a
 * wrong discount or customer name. Use a fresh idempotency key on the re-bill: checkout returns
 * an existing invoice for a repeated key, voided or not.
 *
 * Race safety: the update is a single atomic compare-and-set on `status = PENDING AND paidAmount = 0`.
 * Payments use the matching `status IN (PENDING, PARTIALLY_PAID)` guard on the same document, so a
 * simultaneous void and payment resolve to exactly one winner.
 */
export class BillingVoidService {
  public static async voidInvoice(invoiceId: string, dto: { reason: string }, scope: AuthScope) {
    const reason = dto.reason.trim();

    const updated = await InvoiceModel.findOneAndUpdate(
      {
        _id: invoiceId,
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
        status: InvoiceStatus.PENDING,
        paidAmount: 0,
      },
      {
        $set: {
          status: InvoiceStatus.VOIDED,
          voidedAt: new Date(),
          voidedBy: scope.userId,
          voidReason: reason,
        },
      },
      { new: true }
    );

    if (!updated) {
      // Work out *why*, so the cashier gets an actionable message.
      const existing = await InvoiceModel.findOne({
        _id: invoiceId,
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
      });
      if (!existing) throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');
      if (existing.status === InvoiceStatus.VOIDED) {
        throw new AppError('Invoice is already voided', 409, 'INVOICE_ALREADY_VOIDED');
      }
      throw new AppError(
        'Only unpaid invoices can be voided. Refund the payments instead.',
        409,
        'INVOICE_HAS_PAYMENTS'
      );
    }

    try {
      await AuditService.logAction({
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
        actorId: scope.userId,
        action: 'invoice.void',
        entityType: 'invoice',
        entityId: updated._id.toString(),
        before: { status: InvoiceStatus.PENDING, grandTotal: updated.grandTotal, invoiceNumber: updated.invoiceNumber },
        after: { status: InvoiceStatus.VOIDED },
        reason,
        throwOnError: true,
      });
    } catch (err) {
      // A void without an audit row is not acceptable: put the invoice back.
      await InvoiceModel.updateOne(
        { _id: updated._id, status: InvoiceStatus.VOIDED },
        {
          $set: { status: InvoiceStatus.PENDING },
          $unset: { voidedAt: '', voidedBy: '', voidReason: '' },
        }
      );
      throw err;
    }

    return BillingService.formatInvoice(updated);
  }
}
