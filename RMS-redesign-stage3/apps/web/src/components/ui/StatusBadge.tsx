import React from 'react';
import { Badge, BadgeTone } from './Badge';

/**
 * One place that decides how every backend lifecycle state looks and reads.
 * Keys are the exact enum values from @rms/constants; unknown values fall back
 * to a neutral badge with the raw text instead of crashing.
 */
type Entry = { label: string; tone: BadgeTone };

const MAP: Record<string, Record<string, Entry>> = {
  order: {
    draft: { label: 'Draft', tone: 'neutral' },
    placed: { label: 'Placed', tone: 'info' },
    preparing: { label: 'Preparing', tone: 'warning' },
    ready: { label: 'Ready', tone: 'success' },
    served: { label: 'Served', tone: 'brand' },
    closed: { label: 'Closed', tone: 'neutral' },
    cancelled: { label: 'Cancelled', tone: 'danger' },
  },
  kot: {
    new: { label: 'New', tone: 'info' },
    accepted: { label: 'Accepted', tone: 'info' },
    preparing: { label: 'Preparing', tone: 'warning' },
    ready: { label: 'Ready', tone: 'success' },
    served: { label: 'Served', tone: 'neutral' },
    cancelled: { label: 'Cancelled', tone: 'danger' },
  },
  table: {
    free: { label: 'Free', tone: 'success' },
    occupied: { label: 'Occupied', tone: 'warning' },
    bill_requested: { label: 'Bill requested', tone: 'danger' },
  },
  invoice: {
    pending: { label: 'Unpaid', tone: 'warning' },
    partially_paid: { label: 'Part paid', tone: 'info' },
    paid: { label: 'Paid', tone: 'success' },
    voided: { label: 'Voided', tone: 'neutral' },
    refunded: { label: 'Refunded', tone: 'danger' },
  },
  room: {
    available: { label: 'Available', tone: 'success' },
    occupied: { label: 'Occupied', tone: 'brand' },
    reserved: { label: 'Reserved', tone: 'info' },
    dirty: { label: 'Dirty', tone: 'warning' },
    cleaning: { label: 'Cleaning', tone: 'info' },
    out_of_order: { label: 'Out of order', tone: 'danger' },
  },
  reservation: {
    unconfirmed: { label: 'Unconfirmed', tone: 'warning' },
    confirmed: { label: 'Confirmed', tone: 'info' },
    checked_in: { label: 'Checked in', tone: 'success' },
    checked_out: { label: 'Checked out', tone: 'neutral' },
    cancelled: { label: 'Cancelled', tone: 'danger' },
    no_show: { label: 'No show', tone: 'danger' },
  },
  housekeeping: {
    pending: { label: 'Pending', tone: 'warning' },
    in_progress: { label: 'In progress', tone: 'info' },
    completed: { label: 'Completed', tone: 'success' },
    verified: { label: 'Verified', tone: 'brand' },
  },
  priority: {
    low: { label: 'Low', tone: 'neutral' },
    medium: { label: 'Medium', tone: 'info' },
    high: { label: 'High', tone: 'warning' },
    urgent: { label: 'Urgent', tone: 'danger' },
  },
};

export type StatusKind = keyof typeof MAP;

export function statusLabel(kind: StatusKind, value: string): string {
  return MAP[kind]?.[value]?.label ?? value.replace(/_/g, ' ');
}

export function StatusBadge({ kind, value, className }: { kind: StatusKind; value: string; className?: string }) {
  const entry = MAP[kind]?.[value];
  return (
    <Badge tone={entry?.tone ?? 'neutral'} dot className={className}>
      {entry?.label ?? value.replace(/_/g, ' ')}
    </Badge>
  );
}
