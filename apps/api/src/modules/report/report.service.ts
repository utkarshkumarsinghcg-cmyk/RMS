import mongoose from 'mongoose';
import { AuthScope, SalesReportSummary, DashboardKpiSummary } from '@rms/types';
import { PaymentMethod, PaymentStatus, OrderStatus, TableStatus, KotStatus, InvoiceStatus } from '@rms/constants';
import { AppError } from '../../utils/errors';
import { InvoiceModel } from '../../models/Invoice.model';
import { PaymentModel } from '../../models/Payment.model';
import { RefundModel } from '../../models/Refund.model';
import { OrderModel } from '../../models/Order.model';
import { TableModel } from '../../models/Table.model';
import { KotTicketModel } from '../../models/KotTicket.model';
import { BusinessModel } from '../../models/Business.model';

const MAX_REPORT_RANGE_DAYS = 366;

function formatDateInTimeZone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export interface SalesReportFilter {
  startDate?: string;
  endDate?: string;
  branchId?: string;
  groupBy?: 'day' | 'week' | 'month';
}

export const ReportService = {
  /**
   * Generates branch sales report with integer paise financial calculations (Rule #1, Rule #3, FR-REP-01)
   */
  async getSalesReport(scope: AuthScope, filter: SalesReportFilter): Promise<SalesReportSummary> {
    const businessId = scope.businessId;
    const branchId = filter.branchId || scope.activeBranchId;

    // Strict Tenant Scoping (Rule #2)
    // Non-owner / non-platform_admin cannot query branches outside their assignment
    if (
      filter.branchId &&
      filter.branchId !== scope.activeBranchId &&
      scope.role !== 'owner' &&
      scope.role !== 'platform_admin'
    ) {
      if (!scope.branchIds || !scope.branchIds.includes(filter.branchId)) {
        throw new AppError('Unauthorized branch report access', 403, 'FORBIDDEN');
      }
    }

    const now = new Date();
    const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1); // 1st of current month
    const startDate = filter.startDate ? new Date(filter.startDate) : defaultStart;
    const endDate = filter.endDate ? new Date(filter.endDate) : now;

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      throw new AppError('Invalid startDate or endDate query parameter', 400, 'INVALID_DATE');
    }

    // Ensure endDate covers the end of the day if date only string
    if (filter.endDate && filter.endDate.length <= 10) {
      endDate.setHours(23, 59, 59, 999);
    }

    if (startDate > endDate) {
      throw new AppError('startDate cannot be after endDate', 400, 'INVALID_DATE_RANGE');
    }

    const rangeDays = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
    if (rangeDays > MAX_REPORT_RANGE_DAYS) {
      throw new AppError(
        `Date range cannot exceed ${MAX_REPORT_RANGE_DAYS} days`,
        400,
        'DATE_RANGE_TOO_LARGE'
      );
    }

    const isLiveDb = mongoose.connection.readyState === 1;
    let timeZone = 'Asia/Kolkata';
    if (isLiveDb) {
      const business = await BusinessModel.findById(businessId).select('timezone').lean();
      if ((business as any)?.timezone) {
        timeZone = (business as any).timezone;
      }
    }

    const dateFilter = {
      $gte: startDate,
      $lte: endDate,
    };

    // 1. Fetch Invoices in Period
    const invoiceQuery: any = {
      businessId,
      branchId,
      createdAt: dateFilter,
    };

    const invoices = await InvoiceModel.find(invoiceQuery).lean();

    // 2. Fetch Orders in Period
    const orderQuery: any = {
      businessId,
      branchId,
      createdAt: dateFilter,
    };
    const orders = await OrderModel.find(orderQuery).lean();

    // 3. Fetch Payments in Period
    const paymentQuery: any = {
      businessId,
      branchId,
      createdAt: dateFilter,
    };
    const payments = await PaymentModel.find(paymentQuery).lean();
    const refunds = isLiveDb
      ? await RefundModel.find({ businessId, branchId, createdAt: dateFilter }).lean()
      : [];

    // Aggregate integer paise totals (excluding voided invoices & cancelled orders)
    let grossSalesPaise = 0;
    let taxTotalPaise = 0;
    let discountTotalPaise = 0;
    let serviceChargePaise = 0;
    let settledOrdersCount = 0;
    let validInvoicesCount = 0;
    let validOrdersCount = 0;

    for (const inv of invoices) {
      if (inv.status === InvoiceStatus.VOIDED) continue;
      validInvoicesCount++;
      grossSalesPaise += inv.grandTotal || 0;
      taxTotalPaise += inv.taxTotal || 0;
      discountTotalPaise += inv.discountTotal || 0;
    }

    // Orders financial check
    for (const ord of orders) {
      if (ord.status === OrderStatus.CANCELLED) continue;
      validOrdersCount++;
      serviceChargePaise += ord.serviceCharge || 0;
      if (ord.status === OrderStatus.CLOSED) {
        settledOrdersCount++;
      }
    }

    const netSalesPaise = Math.max(0, grossSalesPaise - discountTotalPaise);

    // Payments Breakdown by Method
    const paymentsByMethod: Record<PaymentMethod, { amountPaise: number; count: number }> = {
      [PaymentMethod.CASH]: { amountPaise: 0, count: 0 },
      [PaymentMethod.CARD]: { amountPaise: 0, count: 0 },
      [PaymentMethod.UPI]: { amountPaise: 0, count: 0 },
    };

    let totalPaidPaise = 0;
    let totalRefundedPaise = 0;

    for (const r of refunds) {
      totalRefundedPaise += r.amount || 0;
    }

    for (const p of payments) {
      if (p.status === PaymentStatus.SETTLED) {
        totalPaidPaise += p.amount || 0;
        const method = p.method as PaymentMethod;
        if (paymentsByMethod[method]) {
          paymentsByMethod[method].amountPaise += p.amount || 0;
          paymentsByMethod[method].count += 1;
        }
      } else if (p.status === PaymentStatus.REFUNDED && refunds.length === 0) {
        totalRefundedPaise += p.amount || 0;
      }
    }

    // Time-series breakdown grouped by date string (YYYY-MM-DD in business timezone)
    const breakdownMap = new Map<string, { salesPaise: number; ordersCount: number; taxPaise: number }>();

    for (const inv of invoices) {
      if (inv.status === InvoiceStatus.VOIDED) continue;
      const dateKey = formatDateInTimeZone(new Date(inv.createdAt), timeZone);
      const existing = breakdownMap.get(dateKey) || { salesPaise: 0, ordersCount: 0, taxPaise: 0 };
      existing.salesPaise += inv.grandTotal || 0;
      existing.ordersCount += 1;
      existing.taxPaise += inv.taxTotal || 0;
      breakdownMap.set(dateKey, existing);
    }

    const breakdown = Array.from(breakdownMap.entries())
      .map(([date, data]) => ({
        date,
        salesPaise: data.salesPaise,
        ordersCount: data.ordersCount,
        taxPaise: data.taxPaise,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      period: {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      },
      grossSalesPaise,
      netSalesPaise,
      taxTotalPaise,
      serviceChargePaise,
      discountTotalPaise,
      totalPaidPaise,
      totalRefundedPaise,
      ordersCount: validOrdersCount,
      settledOrdersCount,
      invoicesCount: validInvoicesCount,
      paymentsByMethod,
      breakdown,
    };
  },

  /**
   * Realtime dashboard KPIs: active orders, revenue, open tables (Rule #1, FR-REP-02)
   */
  async getDashboardKpi(
    scope: AuthScope,
    filter?: { date?: string; branchId?: string }
  ): Promise<DashboardKpiSummary> {
    const businessId = scope.businessId;
    const branchId = filter?.branchId || scope.activeBranchId;

    if (
      filter?.branchId &&
      filter.branchId !== scope.activeBranchId &&
      scope.role !== 'owner' &&
      scope.role !== 'platform_admin' &&
      (!scope.branchIds || !scope.branchIds.includes(filter.branchId))
    ) {
      throw new AppError('Unauthorized branch KPI access', 403, 'FORBIDDEN');
    }

    const targetDate = filter?.date ? new Date(filter.date) : new Date();
    if (Number.isNaN(targetDate.getTime())) {
      throw new AppError('Invalid date query parameter', 400, 'INVALID_DATE');
    }
    const startOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0, 0);
    const endOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 23, 59, 59, 999);

    // 1. Today's settled revenue and order counts (excluding voided/cancelled)
    const todayInvoices = await InvoiceModel.find({
      businessId,
      branchId,
      createdAt: { $gte: startOfDay, $lte: endOfDay },
    }).lean();

    let todayRevenuePaise = 0;
    for (const inv of todayInvoices) {
      if (inv.status === InvoiceStatus.VOIDED) continue;
      todayRevenuePaise += inv.grandTotal || 0;
    }

    const todayOrdersCount = await OrderModel.countDocuments({
      businessId,
      branchId,
      createdAt: { $gte: startOfDay, $lte: endOfDay },
    });

    // 2. Currently active orders (placed, preparing, ready)
    const activeOrdersCount = await OrderModel.countDocuments({
      businessId,
      branchId,
      status: { $in: [OrderStatus.PLACED, OrderStatus.PREPARING, OrderStatus.READY] },
    });

    // 3. Table occupancy statistics
    const tables = await TableModel.find({ businessId, branchId }).lean();
    const totalTables = tables.length;
    let occupiedTables = 0;
    let billRequestedTables = 0;
    let freeTables = 0;

    for (const t of tables) {
      if (t.status === TableStatus.OCCUPIED) {
        occupiedTables++;
      } else if (t.status === TableStatus.BILL_REQUESTED) {
        billRequestedTables++;
      } else {
        freeTables++;
      }
    }

    const occupancyRatePercentage =
      totalTables > 0 ? Math.round(((occupiedTables + billRequestedTables) / totalTables) * 100) : 0;

    // 4. Kitchen tickets breakdown
    const tickets = await KotTicketModel.find({ businessId, branchId }).lean();
    let newTickets = 0;
    let preparingTickets = 0;
    let readyTickets = 0;

    for (const tk of tickets) {
      if (tk.status === KotStatus.NEW) newTickets++;
      else if (tk.status === KotStatus.PREPARING) preparingTickets++;
      else if (tk.status === KotStatus.READY) readyTickets++;
    }

    return {
      todayRevenuePaise,
      todayOrdersCount,
      activeOrdersCount,
      tableOccupancy: {
        total: totalTables,
        occupied: occupiedTables,
        billRequested: billRequestedTables,
        free: freeTables,
        occupancyRatePercentage,
      },
      kitchenTickets: {
        total: tickets.length,
        new: newTickets,
        preparing: preparingTickets,
        ready: readyTickets,
      },
    };
  },
};
