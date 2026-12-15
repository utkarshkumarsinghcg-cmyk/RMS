import { formatPaise } from '@rms/constants';

export function money(
  paise: number,
  currency = 'INR',
  options?: { showZeroDecimals?: boolean }
) {
  return formatPaise(Number.isFinite(paise) ? paise : 0, {
    currency,
    showZeroDecimals: options?.showZeroDecimals,
  });
}

export function rupeesToPaise(value: string | number): number {
  const n = typeof value === 'number' ? value : Number.parseFloat(String(value).replace(/,/g, ''));
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

export function paiseToRupees(paise: number): string {
  return (Math.round(paise || 0) / 100).toFixed(2);
}

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const shortDateFmt = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' });
const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
const weekdayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });

export function formatDate(value?: string | Date | null) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return dateFmt.format(d);
}

export function formatShortDate(value?: string | Date | null) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return shortDateFmt.format(d);
}

export function formatTime(value?: string | Date | null) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return timeFmt.format(d);
}

export function formatDateTime(value?: string | Date | null) {
  if (!value) return '—';
  return `${formatShortDate(value)} · ${formatTime(value)}`;
}

export function formatWeekday(value?: string | Date | null) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return weekdayFmt.format(d);
}

export function formatRelative(value?: string | Date | null) {
  if (!value) return '—';
  const d = new Date(value).getTime();
  if (Number.isNaN(d)) return '—';
  const diff = Math.round((Date.now() - d) / 1000);
  if (diff < 10) return 'just now';
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return formatShortDate(value);
}

export function elapsedSince(value?: string | Date | null) {
  if (!value) return 0;
  const start = new Date(value).getTime();
  if (Number.isNaN(start)) return 0;
  return Math.max(0, Math.floor((Date.now() - start) / 1000));
}

export function formatDuration(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function initials(name?: string | null) {
  if (!name) return '·';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '·';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function titleCase(value?: string | null) {
  if (!value) return '—';
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function todayISO() {
  const d = new Date();
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10);
}

export function addDaysISO(days: number, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10);
}

export function monthStartISO(from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), 1);
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10);
}

export const statusTone: Record<string, 'sage' | 'amber' | 'red' | 'blue' | 'neutral' | 'ink'> = {
  placed: 'amber',
  draft: 'neutral',
  preparing: 'amber',
  ready: 'sage',
  served: 'blue',
  closed: 'neutral',
  cancelled: 'red',
  free: 'sage',
  occupied: 'amber',
  bill_requested: 'red',
  pending: 'amber',
  partially_paid: 'amber',
  paid: 'sage',
  voided: 'neutral',
  refunded: 'red',
  new: 'amber',
  accepted: 'blue',
  available: 'sage',
  reserved: 'blue',
  dirty: 'red',
  cleaning: 'amber',
  out_of_order: 'neutral',
  unconfirmed: 'neutral',
  confirmed: 'blue',
  checked_in: 'sage',
  checked_out: 'neutral',
  no_show: 'red',
  in_progress: 'amber',
  completed: 'sage',
  verified: 'sage',
  active: 'sage',
  invited: 'amber',
  suspended: 'red',
  on_duty: 'sage',
};

export const orderTypeLabel: Record<string, string> = {
  dine_in: 'Dine-in',
  takeaway: 'Takeaway',
  delivery: 'Delivery',
  room_service: 'Room service',
};

export const roleLabel: Record<string, string> = {
  platform_admin: 'Platform admin',
  owner: 'Owner',
  branch_manager: 'Branch manager',
  cashier: 'Cashier',
  waiter: 'Waiter',
  chef: 'Chef',
  receptionist: 'Receptionist',
  housekeeping: 'Housekeeping',
  inventory_staff: 'Inventory',
};

export const methodLabel: Record<string, string> = {
  cash: 'Cash',
  card: 'Card',
  upi: 'UPI',
};

export function csvEscape(value: unknown) {
  const s = String(value ?? '');
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const content = rows.map((r) => r.map(csvEscape).join(',')).join('\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
