import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app';
import { InvoiceModel } from '../../src/models/Invoice.model';
import { PaymentModel } from '../../src/models/Payment.model';
import { RefundModel } from '../../src/models/Refund.model';
import { OrderModel } from '../../src/models/Order.model';
import { TableModel } from '../../src/models/Table.model';
import { BranchModel } from '../../src/models/Branch.model';
import { UserModel } from '../../src/models/User.model';
import { MembershipModel } from '../../src/models/Membership.model';
import { AuditLogModel } from '../../src/models/AuditLog.model';
import {
  SystemRoles,
  InvoiceStatus,
  PaymentStatus,
  PaymentMethod,
  OrderStatus,
  TableStatus,
} from '@rms/constants';
import { generateAccessToken } from '../../src/utils/token';

describe('Billing, Invoicing & Payments Integration Tests (Sunday 12 / Gate 2)', () => {
  const app = createApp();

  const businessAId = '507f1f77bcf86cd799439001';
  const userAId = '507f1f77bcf86cd799439002';
  const branchAId = '507f1f77bcf86cd799439003';
  const order1Id = '507f1f77bcf86cd799439045';
  const table1Id = '507f1f77bcf86cd799439030';
  const invoice1Id = '507f1f77bcf86cd799439080';
  const payment1Id = '507f1f77bcf86cd799439090';

  const cashierToken = generateAccessToken({
    userId: userAId,
    businessId: businessAId,
    activeBranchId: branchAId,
    role: SystemRoles.CASHIER,
  });

  const ownerToken = generateAccessToken({
    userId: userAId,
    businessId: businessAId,
    activeBranchId: branchAId,
    role: SystemRoles.OWNER,
  });

  const businessBToken = generateAccessToken({
    userId: '607f1f77bcf86cd799439002',
    businessId: '607f1f77bcf86cd799439001',
    activeBranchId: '607f1f77bcf86cd799439003',
    role: SystemRoles.CASHIER,
  });

  const mockUser = {
    _id: userAId,
    email: 'cashier@restaurant.com',
    name: 'Cashier Staff',
    isActive: true,
  };

  const mockCashierMembership = {
    _id: '507f1f77bcf86cd799439006',
    userId: userAId,
    businessId: businessAId,
    role: SystemRoles.CASHIER,
    assignedBranchIds: [branchAId],
    status: 'active',
  };

  const mockBranch = {
    _id: branchAId,
    businessId: businessAId,
    name: 'Main Branch',
    code: 'MUM',
    isActive: true,
  };

  const mockOrder = {
    _id: order1Id,
    businessId: businessAId,
    branchId: branchAId,
    tableId: table1Id,
    orderNumber: 'ORD-MUM-839101',
    orderType: 'dine_in',
    status: OrderStatus.READY,
    items: [
      {
        menuItemId: '507f1f77bcf86cd799439060',
        nameSnapshot: 'Paneer Butter Masala',
        priceSnapshot: 38000,
        taxRateSnapshot: 5,
        quantity: 2,
        modifiers: [{ name: 'Spice Level', optionName: 'Medium', priceInPaise: 0 }],
      },
    ],
    subtotal: 76000,
    taxTotal: 3800,
    serviceCharge: 0,
    discountTotal: 0,
    grandTotal: 79800,
    save: vi.fn().mockResolvedValue(true),
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Order Checkout -> Invoice Generation (FR-BILL-01)', () => {
    it('POST /api/v1/orders/:id/checkout creates an invoice with line snapshots and marks table BILL_REQUESTED', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockCashierMembership as any);
      vi.spyOn(OrderModel, 'findOne').mockResolvedValue(mockOrder as any);
      vi.spyOn(InvoiceModel, 'findOne').mockResolvedValue(null);
      vi.spyOn(BranchModel, 'findById').mockResolvedValue(mockBranch as any);
      vi.spyOn(TableModel, 'findOneAndUpdate').mockResolvedValue({ _id: table1Id } as any);

      const createdInvoice = {
        _id: invoice1Id,
        businessId: businessAId,
        branchId: branchAId,
        orderId: order1Id,
        invoiceNumber: 'INV-MUM-998877',
        customerName: 'Aarav Sharma',
        items: [
          {
            menuItemId: '507f1f77bcf86cd799439060',
            nameSnapshot: 'Paneer Butter Masala',
            priceSnapshot: 38000,
            taxRateSnapshot: 5,
            quantity: 2,
            modifiers: [{ name: 'Spice Level', optionName: 'Medium', priceInPaise: 0 }],
            lineSubtotal: 76000,
            lineTax: 3800,
            lineTotal: 79800,
          },
        ],
        subtotal: 76000,
        taxTotal: 3800,
        serviceCharge: 0,
        discountTotal: 0,
        grandTotal: 79800,
        paidAmount: 0,
        status: InvoiceStatus.PENDING,
        issuedAt: new Date(),
        createdBy: userAId,
      };

      vi.spyOn(InvoiceModel, 'create').mockResolvedValue(createdInvoice as any);

      const res = await request(app)
        .post(`/api/v1/orders/${order1Id}/checkout`)
        .set('Authorization', `Bearer ${cashierToken}`)
        .send({
          customerName: 'Aarav Sharma',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.invoiceNumber).toBe('INV-MUM-998877');
      expect(res.body.data.grandTotal).toBe(79800);
      expect(res.body.data.status).toBe(InvoiceStatus.PENDING);
      expect(TableModel.findOneAndUpdate).toHaveBeenCalledWith(
        { _id: table1Id, businessId: businessAId, status: TableStatus.OCCUPIED },
        { status: TableStatus.BILL_REQUESTED }
      );
    });
  });

  describe('Payment Settlement & Partial Payments (FR-BILL-02, Gate 2)', () => {
    it('POST /api/v1/invoices/:id/payments records partial payment and transitions invoice to PARTIALLY_PAID', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockCashierMembership as any);

      const mockInvoiceDoc = {
        _id: invoice1Id,
        businessId: businessAId,
        branchId: branchAId,
        orderId: order1Id,
        invoiceNumber: 'INV-MUM-998877',
        grandTotal: 79800,
        paidAmount: 0,
        status: InvoiceStatus.PENDING,
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(InvoiceModel, 'findOne').mockResolvedValue(mockInvoiceDoc as any);
      vi.spyOn(PaymentModel, 'findOne').mockResolvedValue(null);

      const mockCreatedPayment = {
        _id: payment1Id,
        businessId: businessAId,
        branchId: branchAId,
        invoiceId: invoice1Id,
        orderId: order1Id,
        method: PaymentMethod.CASH,
        amount: 40000,
        status: PaymentStatus.SETTLED,
        reference: 'Cash Tender',
        recordedBy: userAId,
      };

      vi.spyOn(PaymentModel, 'create').mockResolvedValue(mockCreatedPayment as any);

      const res = await request(app)
        .post(`/api/v1/invoices/${invoice1Id}/payments`)
        .set('Authorization', `Bearer ${cashierToken}`)
        .send({
          method: PaymentMethod.CASH,
          amount: 40000,
          reference: 'Cash Tender',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.amount).toBe(40000);
      expect(mockInvoiceDoc.paidAmount).toBe(40000);
      expect(mockInvoiceDoc.status).toBe(InvoiceStatus.PARTIALLY_PAID);
      expect(mockInvoiceDoc.save).toHaveBeenCalled();
    });

    it('second payment settles invoice, transitions parent order to CLOSED, and frees table (Gate 2 Workflow)', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockCashierMembership as any);

      const mockInvoiceDoc = {
        _id: invoice1Id,
        businessId: businessAId,
        branchId: branchAId,
        orderId: order1Id,
        invoiceNumber: 'INV-MUM-998877',
        grandTotal: 79800,
        paidAmount: 40000, // Remaining: 39800
        status: InvoiceStatus.PARTIALLY_PAID,
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(InvoiceModel, 'findOne').mockResolvedValue(mockInvoiceDoc as any);
      vi.spyOn(PaymentModel, 'findOne').mockResolvedValue(null);

      const mockCreatedPayment2 = {
        _id: '507f1f77bcf86cd799439091',
        businessId: businessAId,
        branchId: branchAId,
        invoiceId: invoice1Id,
        orderId: order1Id,
        method: PaymentMethod.UPI,
        amount: 39800,
        status: PaymentStatus.SETTLED,
        reference: 'UPI-REF-1234',
        recordedBy: userAId,
      };

      vi.spyOn(PaymentModel, 'create').mockResolvedValue(mockCreatedPayment2 as any);
      vi.spyOn(OrderModel, 'findOne').mockResolvedValue(mockOrder as any);
      vi.spyOn(TableModel, 'findOneAndUpdate').mockResolvedValue({ _id: table1Id } as any);

      const res = await request(app)
        .post(`/api/v1/invoices/${invoice1Id}/payments`)
        .set('Authorization', `Bearer ${cashierToken}`)
        .send({
          method: PaymentMethod.UPI,
          amount: 39800,
          reference: 'UPI-REF-1234',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(mockInvoiceDoc.paidAmount).toBe(79800);
      expect(mockInvoiceDoc.status).toBe(InvoiceStatus.PAID);
      expect(mockOrder.status).toBe(OrderStatus.CLOSED);
      expect(mockOrder.save).toHaveBeenCalled();
      expect(TableModel.findOneAndUpdate).toHaveBeenCalledWith(
        { _id: table1Id, businessId: businessAId },
        { status: TableStatus.FREE }
      );
    });

    it('rejects payment amount exceeding remaining balance with 400', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockCashierMembership as any);

      const mockInvoiceDoc = {
        _id: invoice1Id,
        businessId: businessAId,
        branchId: branchAId,
        grandTotal: 79800,
        paidAmount: 70000, // Only 9800 left
        status: InvoiceStatus.PARTIALLY_PAID,
      };

      vi.spyOn(InvoiceModel, 'findOne').mockResolvedValue(mockInvoiceDoc as any);

      const res = await request(app)
        .post(`/api/v1/invoices/${invoice1Id}/payments`)
        .set('Authorization', `Bearer ${cashierToken}`)
        .send({
          method: PaymentMethod.CASH,
          amount: 20000, // Exceeds balance
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('PAYMENT_EXCEEDS_BALANCE');
    });

    it('enforces idempotency key deduplication (Rule #10)', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockCashierMembership as any);

      const existingPayment = {
        _id: payment1Id,
        invoiceId: invoice1Id,
        orderId: order1Id,
        method: PaymentMethod.UPI,
        amount: 50000,
        status: PaymentStatus.SETTLED,
        idempotencyKey: 'idemp-uuid-5555',
      };

      vi.spyOn(PaymentModel, 'findOne').mockResolvedValue(existingPayment as any);

      const res = await request(app)
        .post(`/api/v1/invoices/${invoice1Id}/payments`)
        .set('Authorization', `Bearer ${cashierToken}`)
        .send({
          method: PaymentMethod.UPI,
          amount: 50000,
          idempotencyKey: 'idemp-uuid-5555',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(payment1Id);
    });

    it('settled invoices are immutable and reject subsequent payments (Rule #4, FR-BILL-05)', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockCashierMembership as any);

      const mockPaidInvoice = {
        _id: invoice1Id,
        businessId: businessAId,
        branchId: branchAId,
        grandTotal: 79800,
        paidAmount: 79800,
        status: InvoiceStatus.PAID,
      };

      vi.spyOn(InvoiceModel, 'findOne').mockResolvedValue(mockPaidInvoice as any);

      const res = await request(app)
        .post(`/api/v1/invoices/${invoice1Id}/payments`)
        .set('Authorization', `Bearer ${cashierToken}`)
        .send({
          method: PaymentMethod.CASH,
          amount: 1000,
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVOICE_ALREADY_SETTLED');
    });
  });

  describe('Refunds & Audit Logging (Rule #4, Rule #8, FR-BILL-06)', () => {
    it('creates refund counter-entry and writes audit log with mandatory reason', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue({
        ...mockCashierMembership,
        role: SystemRoles.OWNER,
      } as any);

      const mockInvoice = {
        _id: invoice1Id,
        businessId: businessAId,
        branchId: branchAId,
        paidAmount: 79800,
        status: InvoiceStatus.PAID,
        save: vi.fn().mockResolvedValue(true),
      };

      const mockPayment = {
        _id: payment1Id,
        amount: 79800,
      };

      vi.spyOn(InvoiceModel, 'findOne').mockResolvedValue(mockInvoice as any);
      vi.spyOn(PaymentModel, 'findOne').mockResolvedValue(mockPayment as any);
      vi.spyOn(RefundModel, 'create').mockResolvedValue({
        _id: '507f1f77bcf86cd799439095',
        amount: 20000,
        reason: 'Guest returned spoiled dish',
        createdAt: new Date(),
      } as any);
      vi.spyOn(AuditLogModel, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .post(`/api/v1/invoices/${invoice1Id}/refunds`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          paymentId: payment1Id,
          amount: 20000,
          reason: 'Guest returned spoiled dish',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(AuditLogModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'PAYMENT_REFUND',
          reason: 'Guest returned spoiled dish',
        })
      );
    });
  });

  describe('Cross-Tenant Data Isolation (Rule #2)', () => {
    it('prevents user from Business B from accessing Business A invoice', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        _id: '607f1f77bcf86cd799439002',
        email: 'other@tenant.com',
        isActive: true,
        select: vi.fn().mockResolvedValue({
          _id: '607f1f77bcf86cd799439002',
          email: 'other@tenant.com',
          isActive: true,
        }),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue({
        userId: '607f1f77bcf86cd799439002',
        businessId: '607f1f77bcf86cd799439001',
        role: SystemRoles.CASHIER,
        assignedBranchIds: ['607f1f77bcf86cd799439003'],
        status: 'active',
      } as any);

      vi.spyOn(InvoiceModel, 'findOne').mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/v1/invoices/${invoice1Id}`)
        .set('Authorization', `Bearer ${businessBToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVOICE_NOT_FOUND');
    });
  });
});
