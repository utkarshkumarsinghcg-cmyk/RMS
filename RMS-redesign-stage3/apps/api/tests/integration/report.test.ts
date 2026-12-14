import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app';
import { InvoiceModel } from '../../src/models/Invoice.model';
import { PaymentModel } from '../../src/models/Payment.model';
import { OrderModel } from '../../src/models/Order.model';
import { TableModel } from '../../src/models/Table.model';
import { KotTicketModel } from '../../src/models/KotTicket.model';
import { UserModel } from '../../src/models/User.model';
import { MembershipModel } from '../../src/models/Membership.model';
import {
  SystemRoles,
  InvoiceStatus,
  PaymentStatus,
  PaymentMethod,
  OrderStatus,
  TableStatus,
  KotStatus,
} from '@rms/constants';
import { generateAccessToken } from '../../src/utils/token';

describe('Sales Reports & Realtime KPIs Integration Tests (Sunday 17)', () => {
  const app = createApp();

  const businessAId = '507f1f77bcf86cd799439001';
  const userAId = '507f1f77bcf86cd799439002';
  const branchAId = '507f1f77bcf86cd799439003';
  const unassignedBranchId = '507f1f77bcf86cd799439099';

  const ownerToken = generateAccessToken({
    userId: userAId,
    businessId: businessAId,
    activeBranchId: branchAId,
    role: SystemRoles.OWNER,
  });

  const managerToken = generateAccessToken({
    userId: userAId,
    businessId: businessAId,
    activeBranchId: branchAId,
    role: SystemRoles.BRANCH_MANAGER,
  });

  const waiterToken = generateAccessToken({
    userId: userAId,
    businessId: businessAId,
    activeBranchId: branchAId,
    role: SystemRoles.WAITER,
  });

  const mockUser = {
    _id: userAId,
    email: 'owner@restaurant.com',
    name: 'Owner User',
    isActive: true,
  };

  const mockOwnerMembership = {
    _id: '507f1f77bcf86cd799439005',
    userId: userAId,
    businessId: businessAId,
    role: SystemRoles.OWNER,
    assignedBranchIds: [branchAId],
    status: 'active',
  };

  const mockManagerMembership = {
    _id: '507f1f77bcf86cd799439006',
    userId: userAId,
    businessId: businessAId,
    role: SystemRoles.BRANCH_MANAGER,
    assignedBranchIds: [branchAId],
    status: 'active',
  };

  const mockWaiterMembership = {
    _id: '507f1f77bcf86cd799439007',
    userId: userAId,
    businessId: businessAId,
    role: SystemRoles.WAITER,
    assignedBranchIds: [branchAId],
    status: 'active',
  };

  const sampleInvoices = [
    {
      _id: '507f1f77bcf86cd799439081',
      businessId: businessAId,
      branchId: branchAId,
      grandTotal: 125000, // ₹1250.00
      taxTotal: 6250,     // ₹62.50
      discountTotal: 5000,// ₹50.00
      status: InvoiceStatus.SETTLED,
      createdAt: new Date('2026-11-20T12:00:00Z'),
    },
    {
      _id: '507f1f77bcf86cd799439082',
      businessId: businessAId,
      branchId: branchAId,
      grandTotal: 84000,  // ₹840.00
      taxTotal: 4200,     // ₹42.00
      discountTotal: 0,
      status: InvoiceStatus.SETTLED,
      createdAt: new Date('2026-11-20T14:30:00Z'),
    },
  ];

  const sampleOrders = [
    {
      _id: '507f1f77bcf86cd799439041',
      businessId: businessAId,
      branchId: branchAId,
      status: OrderStatus.CLOSED,
      serviceCharge: 10000, // ₹100.00
      createdAt: new Date('2026-11-20T12:00:00Z'),
    },
    {
      _id: '507f1f77bcf86cd799439042',
      businessId: businessAId,
      branchId: branchAId,
      status: OrderStatus.CLOSED,
      serviceCharge: 0,
      createdAt: new Date('2026-11-20T14:30:00Z'),
    },
  ];

  const samplePayments = [
    {
      _id: '507f1f77bcf86cd799439091',
      businessId: businessAId,
      branchId: branchAId,
      method: PaymentMethod.UPI,
      amount: 125000,
      status: PaymentStatus.SETTLED,
      createdAt: new Date('2026-11-20T12:10:00Z'),
    },
    {
      _id: '507f1f77bcf86cd799439092',
      businessId: businessAId,
      branchId: branchAId,
      method: PaymentMethod.CASH,
      amount: 84000,
      status: PaymentStatus.SETTLED,
      createdAt: new Date('2026-11-20T14:35:00Z'),
    },
  ];

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Branch Sales Reporting (FR-REP-01)', () => {
    it('GET /api/v1/reports/sales aggregates gross sales, taxes, discounts, and payment methods in integer paise', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);
      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockOwnerMembership as any);

      vi.spyOn(InvoiceModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue(sampleInvoices),
      } as any);

      vi.spyOn(OrderModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue(sampleOrders),
      } as any);

      vi.spyOn(PaymentModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue(samplePayments),
      } as any);

      const res = await request(app)
        .get('/api/v1/reports/sales?startDate=2026-11-01&endDate=2026-11-30')
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const report = res.body.data;
      // grandTotal is already net of discount, so gross adds the 5000 discount back.
      expect(report.grossSalesPaise).toBe(214000); // (125000 + 5000) + 84000 = 214000 paise (₹2140.00)
      expect(report.taxTotalPaise).toBe(10450);     // 6250 + 4200 = 10450 paise (₹104.50)
      expect(report.discountTotalPaise).toBe(5000); // 5000 paise (₹50.00)
      expect(report.netSalesPaise).toBe(209000);    // 214000 - 5000 = 209000 paise = amount actually billed
      expect(report.totalPaidPaise).toBe(209000);   // 125000 (UPI) + 84000 (Cash)
      expect(report.ordersCount).toBe(2);
      expect(report.settledOrdersCount).toBe(2);
      expect(report.invoicesCount).toBe(2);

      // Payment method breakdown
      expect(report.paymentsByMethod.upi.amountPaise).toBe(125000);
      expect(report.paymentsByMethod.upi.count).toBe(1);
      expect(report.paymentsByMethod.cash.amountPaise).toBe(84000);
      expect(report.paymentsByMethod.cash.count).toBe(1);

      // Time series breakdown
      expect(report.breakdown).toHaveLength(1);
      expect(report.breakdown[0].date).toBe('2026-11-20');
      expect(report.breakdown[0].salesPaise).toBe(209000);
    });

    it('GET /api/v1/reports/sales denies access to Waiter role lacking reports.sales.view (Rule #2 & Rule #7)', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);
      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockWaiterMembership as any);

      const res = await request(app)
        .get('/api/v1/reports/sales')
        .set('Authorization', `Bearer ${waiterToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('GET /api/v1/reports/sales denies manager querying unassigned branch (Rule #2 Tenant Scoping)', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);
      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockManagerMembership as any);

      const res = await request(app)
        .get(`/api/v1/reports/sales?branchId=${unassignedBranchId}`)
        .set('Authorization', `Bearer ${managerToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('Realtime Dashboard KPIs (FR-REP-02)', () => {
    it('GET /api/v1/reports/dashboard-kpi returns today revenue, orders count, table occupancy, and kitchen tickets', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);
      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockOwnerMembership as any);

      vi.spyOn(InvoiceModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          { grandTotal: 50000 },
          { grandTotal: 75000 },
        ]),
      } as any);

      vi.spyOn(OrderModel, 'countDocuments')
        .mockResolvedValueOnce(5) // todayOrdersCount
        .mockResolvedValueOnce(3); // activeOrdersCount

      vi.spyOn(TableModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          { status: TableStatus.OCCUPIED },
          { status: TableStatus.OCCUPIED },
          { status: TableStatus.BILL_REQUESTED },
          { status: TableStatus.FREE },
        ]),
      } as any);

      vi.spyOn(KotTicketModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          { status: KotStatus.NEW },
          { status: KotStatus.PREPARING },
          { status: KotStatus.READY },
        ]),
      } as any);

      const res = await request(app)
        .get('/api/v1/reports/dashboard-kpi')
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const kpis = res.body.data;
      expect(kpis.todayRevenuePaise).toBe(125000); // ₹1,250.00
      expect(kpis.todayOrdersCount).toBe(5);
      expect(kpis.activeOrdersCount).toBe(3);
      expect(kpis.tableOccupancy.total).toBe(4);
      expect(kpis.tableOccupancy.occupied).toBe(2);
      expect(kpis.tableOccupancy.billRequested).toBe(1);
      expect(kpis.tableOccupancy.free).toBe(1);
      expect(kpis.tableOccupancy.occupancyRatePercentage).toBe(75); // (2+1)/4 * 100 = 75%
      expect(kpis.kitchenTickets.total).toBe(3);
      expect(kpis.kitchenTickets.new).toBe(1);
      expect(kpis.kitchenTickets.preparing).toBe(1);
      expect(kpis.kitchenTickets.ready).toBe(1);
    });
  });
});
