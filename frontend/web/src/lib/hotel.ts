import type { ApiGuest, ApiReservation } from './types';

export interface RoomStatusVisual {
  label: string;
  short: string;
  hint: string;
  dot: string;
  tile: string;
  stripe: string;
  text: string;
}

export const roomStatusVisual: Record<string, RoomStatusVisual> = {
  available: {
    label: 'Available',
    short: 'Clean',
    hint: 'Ready to sell',
    dot: 'bg-sage',
    tile: 'border-line bg-card hover:border-sage/60',
    stripe: 'bg-sage/70',
    text: 'text-[#3D5233]',
  },
  occupied: {
    label: 'Occupied',
    short: 'In house',
    hint: 'Guest in residence',
    dot: 'bg-saffron',
    tile: 'border-[#E3C68C] bg-amber-bg/30 hover:border-saffron/70',
    stripe: 'bg-saffron',
    text: 'text-[#8A5B13]',
  },
  reserved: {
    label: 'Reserved',
    short: 'Held',
    hint: 'Arrival expected',
    dot: 'bg-[#33546B]',
    tile: 'border-[#C9D7E0] bg-blue-bg/40 hover:border-[#8FB0C4]',
    stripe: 'bg-[#5E87A3]',
    text: 'text-blue-ink',
  },
  dirty: {
    label: 'Dirty',
    short: 'Turn',
    hint: 'Needs housekeeping',
    dot: 'bg-oxblood',
    tile: 'border-[#E6C2BE] bg-red-bg/40 hover:border-oxblood/60',
    stripe: 'bg-oxblood',
    text: 'text-oxblood',
  },
  cleaning: {
    label: 'Cleaning',
    short: 'Cleaning',
    hint: 'Housekeeping in progress',
    dot: 'bg-saffron',
    tile: 'border-[#E3C68C] bg-amber-bg/20 hover:border-saffron/60',
    stripe: 'bg-saffron/80',
    text: 'text-[#8A5B13]',
  },
  out_of_order: {
    label: 'Out of order',
    short: 'OOO',
    hint: 'Not sellable',
    dot: 'bg-muted',
    tile:
      'border-line bg-[repeating-linear-gradient(135deg,#F5F2E9,#F5F2E9_9px,#EDE9DE_9px,#EDE9DE_10px)] hover:border-line-strong',
    stripe: 'bg-muted/50',
    text: 'text-muted',
  },
};

export const fallbackRoomVisual = roomStatusVisual.available;

export function roomVisual(status?: string | null): RoomStatusVisual {
  return (status && roomStatusVisual[status]) || fallbackRoomVisual;
}

export const floorRoomStatusOptions = [
  { value: 'available', label: 'Available' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'dirty', label: 'Dirty' },
  { value: 'cleaning', label: 'Cleaning' },
  { value: 'out_of_order', label: 'Out of order' },
];

export const roomFormStatusOptions = [
  { value: 'available', label: 'Available' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'dirty', label: 'Dirty' },
  { value: 'cleaning', label: 'Cleaning' },
  { value: 'out_of_order', label: 'Out of order' },
];

export const reservationSourceLabel: Record<string, string> = {
  walk_in: 'Walk-in',
  phone: 'Phone',
  direct_web: 'Direct web',
  ota: 'OTA / agent',
};

export const sourceOptions = [
  { value: 'walk_in', label: 'Walk-in' },
  { value: 'phone', label: 'Phone' },
  { value: 'direct_web', label: 'Direct web' },
  { value: 'ota', label: 'OTA / agent' },
];

export const idProofOptions = [
  { value: 'aadhaar', label: 'Aadhaar' },
  { value: 'passport', label: 'Passport' },
  { value: 'driving_license', label: 'Driving licence' },
  { value: 'voter_id', label: 'Voter ID' },
  { value: 'other', label: 'Other document' },
];

export const housekeepingTypeLabel: Record<string, string> = {
  cleaning: 'Room cleaning',
  deep_clean: 'Deep clean',
  linen_change: 'Linen change',
  inspection: 'Inspection',
  maintenance: 'Maintenance',
};

export const housekeepingTypeOptions = Object.entries(housekeepingTypeLabel).map(([value, label]) => ({
  value,
  label,
}));

export const housekeepingPriorityLabel: Record<string, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

export const priorityTone: Record<string, 'neutral' | 'blue' | 'amber' | 'red'> = {
  low: 'neutral',
  medium: 'blue',
  high: 'amber',
  urgent: 'red',
};

export const housekeepingColumns = [
  { status: 'pending', label: 'Queued' },
  { status: 'in_progress', label: 'In progress' },
  { status: 'completed', label: 'Completed' },
  { status: 'verified', label: 'Verified' },
] as const;

export const standardChecklist = [
  'Strip and remake bed',
  'Bathroom deep clean',
  'Replace towels & linen',
  'Restock minibar & amenities',
  'Vacuum and dust surfaces',
  'Check electronics & lights',
];

export function nightsBetween(checkIn?: string | null, checkOut?: string | null) {
  if (!checkIn || !checkOut) return 1;
  const start = new Date(checkIn).getTime();
  const end = new Date(checkOut).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 1;
  return Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
}

export function guestOfReservation(reservation: ApiReservation): ApiGuest | null {
  if (typeof reservation.guestId === 'object' && reservation.guestId) return reservation.guestId;
  return null;
}

export function guestNameOf(reservation: ApiReservation) {
  return guestOfReservation(reservation)?.name || reservation.guestSnapshot?.name || 'Guest';
}

export function guestPhoneOf(reservation: ApiReservation) {
  return guestOfReservation(reservation)?.phone || reservation.guestSnapshot?.phone || '';
}

export function roomNumberOf(reservation: ApiReservation) {
  return typeof reservation.roomId === 'object' && reservation.roomId ? reservation.roomId.roomNumber : null;
}

export function roomIdOf(reservation: ApiReservation) {
  if (!reservation.roomId) return null;
  return typeof reservation.roomId === 'object' ? reservation.roomId.id : reservation.roomId;
}

export function roomTypeNameOf(reservation: ApiReservation) {
  return typeof reservation.roomTypeId === 'object' && reservation.roomTypeId
    ? reservation.roomTypeId.name
    : 'Room';
}

export function roomTypeIdOf(reservation: ApiReservation) {
  return typeof reservation.roomTypeId === 'object' && reservation.roomTypeId
    ? reservation.roomTypeId.id
    : reservation.roomTypeId;
}

export function toDateInput(value?: string | Date | null) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10);
}

export function stayLabel(checkInDate?: string | null, checkOutDate?: string | null) {
  const nights = nightsBetween(checkInDate, checkOutDate);
  return `${nights} night${nights === 1 ? '' : 's'}`;
}

export function occupancyLabel(reservation: ApiReservation) {
  const adults = reservation.adults || 1;
  const children = reservation.children || 0;
  return `${adults} adult${adults === 1 ? '' : 's'}${children ? ` · ${children} child${children === 1 ? '' : 'ren'}` : ''}`;
}
