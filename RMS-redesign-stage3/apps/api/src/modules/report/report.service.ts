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

function getTimeZoneDayBounds(
  dateInput: Date | string,
  timeZone: string
): { startOfDay: Date; endOfDay: Date } {
  let dateKey: string;
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    dateKey = dateInput.trim();
  } else {
    const parsed = dateInput instanceof Date ? dateInput : new Date(dateInput);
    dateKey = formatDateInTimeZone(parsed, timeZone);
  }

  const [y, m, d] = dateKey.split('-').map(Number);
  const refUtc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));

  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(refUtc);

    const getPart = (type: string) => Number(parts.find((p) => p.type === type)?.value || 0);
    const tzWallUtcMs = Date.UTC(
      getPart('year'),
      getPart('month') - 1,
      getPart('day'),
      getPart('hour'),
      getPart('minute'),
      getPart('second')
    );
    const offsetMs = tzWallUtcMs - refUtc.getTime();
    return {
      startOfDay: new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - offsetMs),
      endOfDay: new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - offsetMs),
    };
  } catch {
    return {
      startOfDay: new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0)),
      endOfDay: new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999)),
    };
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

    const isLiveDb = mongoose.connection.readyState === 1;
    let timeZone = 'Asia/Kolkata';
    if (isLiveDb) {
      const business = await BusinessModel.findById(businessId).select('timezone').lean();
      if ((business as any)?.timezone) {
        timeZone = (business as any).timezone;
      }
    }

    const now = new Date();
    const defaultStart = getTimeZoneDayBounds(
      `${formatDateInTimeZone(now, timeZone).slice(0, 7)}-01`,
      timeZone
    ).startOfDay;
    const rawStart = filter.startDate ? new Date(filter.startDate) : defaultStart;
    const rawEnd = filter.endDate ? new Date(filter.endDate) : now;

    if (Number.isNaN(rawStart.getTime()) || Number.isNaN(rawEnd.getTime())) {
      throw new AppError('Invalid startDate or endDate query parameter', 400, 'INVALID_DATE');
    }

    const startDate =
      filter.startDate && /^\d{4}-\d{2}-\d{2}$/.test(filter.startDate.trim())
        ? getTimeZoneDayBounds(filter.startDate, timeZone).startOfDay
        : rawStart;
    const endDate =
      filter.endDate && /^\d{4}-\d{2}-\d{2}$/.test(filter.endDate.trim())
        ? getTimeZoneDayBounds(filter.endDate, timeZone).endOfDay
        : filter.endDate && filter.endDate.length <= 10
          ? new Date(rawEnd.setHours(23, 59, 59, 999))
          : rawEnd;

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
      // `grandTotal` is already net of the discount (subtotal + tax + service - discount), so gross
      // adds the discount back. Net (below) then equals what customers were actually billed.
      grossSalesPaise += (inv.grandTotal || 0) + (inv.discountTotal || 0);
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

    if (filter?.date) {
      const parsedDate = new Date(filter.date);
      if (Number.isNaN(parsedDate.getTime())) {
        throw new AppError('Invalid date query parameter', 400, 'INVALID_DATE');
      }
    }

    const isLiveDb = mongoose.connection.readyState === 1;
    let timeZone = 'Asia/Kolkata';
    if (isLiveDb) {
      const business = await BusinessModel.findById(businessId).select('timezone').lean();
      if ((business as any)?.timezone) {
        timeZone = (business as any).timezone;
      }
    }

    const { startOfDay, endOfDay } = getTimeZoneDayBounds(filter?.date || new Date(), timeZone);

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
      status: { $ne: OrderStatus.CANCELLED },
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

    // 4. Active Kitchen tickets breakdown (indexed filter; avoids loading historical served/cancelled tickets)
    const tickets = await KotTicketModel.find({
      businessId,
      branchId,
      status: { $in: [KotStatus.NEW, KotStatus.PREPARING, KotStatus.READY] },
    }).lean();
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
