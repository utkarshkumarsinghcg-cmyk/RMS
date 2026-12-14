'use client';

import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Clock, LogOut, MapPin } from 'lucide-react';
import { Permissions } from '@rms/constants';
import { apiFetch } from '@/lib/api';
import { errorMessage } from '@/lib/forms';
import { formatDuration } from '@/lib/time';
import { useAuth } from '@/context/AuthContext';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ReasonDialog } from '@/components/shared/ReasonDialog';

export interface AttendanceRow {
  _id?: string;
  id?: string;
  staffName: string;
  staffEmail: string;
  staffRole: string;
  branchName: string;
  location?: { address?: string };
  punchInTime: string;
  punchOutTime?: string;
  status: string;
}

const rid = (r: AttendanceRow) => (r._id || r.id) as string;

/**
 * Shift log. Everyone with attendance access can end THEIR OWN open shift; managers (who can
 * also view staff) can close a colleague's forgotten shift with a reason (audited server-side).
 * Check-in stays in the mobile app, where the selfie + location it requires can be captured.
 */
export function AttendancePanel({ records, onChanged }: { records: AttendanceRow[]; onChanged: () => void }) {
  const { user, hasPermission } = useAuth();
  const { toast } = useToast();
  const canRecord = hasPermission(Permissions.STAFF_ATTENDANCE_MANAGE);
  const isManager = canRecord && hasPermission(Permissions.STAFF_VIEW);

  const [checkingOut, setCheckingOut] = useState(false);
  const [closing, setClosing] = useState<AttendanceRow | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ownOpen = records.find((r) => r.status === 'ON_DUTY' && user?.email && r.staffEmail?.toLowerCase() === user.email.toLowerCase());

  const checkOut = useMutation({
    mutationFn: () => apiFetch('/staff/attendance/check-out', { method: 'POST', body: JSON.stringify({}) }),
    onSuccess: () => { toast({ type: 'success', title: 'Checked out', message: 'Your shift has ended.' }); setCheckingOut(false); onChanged(); },
    onError: (e) => setError(errorMessage(e)),
  });
  const close = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => apiFetch(`/staff/attendance/${id}/close`, { method: 'POST', body: JSON.stringify({ reason }) }),
    onSuccess: () => { toast({ type: 'success', title: 'Shift closed' }); setClosing(null); onChanged(); },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <section aria-label="Attendance" className="rounded-xl bg-white p-5 shadow-card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">Shift attendance</h2>
        {ownOpen && canRecord && (
          <Button size="sm" variant="outline" onClick={() => { setError(null); setCheckingOut(true); }}>
            <LogOut className="h-4 w-4" aria-hidden="true" /> Check out
          </Button>
        )}
      </div>

      {records.length === 0 ? (
        <EmptyState title="No shifts recorded" description="Staff check in from the mobile app. Their shifts show up here." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {records.map((rec) => {
            const open = rec.status === 'ON_DUTY';
            return (
              <li key={rid(rec)} className="flex flex-col gap-1.5 rounded-lg border border-slate-200 p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-900">{rec.staffName}</span>
                  <Badge tone={open ? 'success' : 'neutral'} dot>{open ? 'On duty' : 'Completed'}</Badge>
                </div>
                <div className="text-xs capitalize text-slate-600">{rec.staffRole.replace(/_/g, ' ')} · {rec.branchName}</div>
                <div className="num flex items-center gap-1.5 text-slate-700">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                  {new Date(rec.punchInTime).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  {rec.punchOutTime && <> → {new Date(rec.punchOutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</>}
                  <span className="text-slate-600">· {formatDuration(rec.punchInTime, rec.punchOutTime)}{open ? ' so far' : ''}</span>
                </div>
                {rec.location?.address && (
                  <div className="flex items-start gap-1.5 text-xs text-slate-600"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{rec.location.address}</div>
                )}
                {open && isManager && rec !== ownOpen && (
                  <Button size="sm" variant="outline" className="mt-1 self-start" onClick={() => { setError(null); setClosing(rec); }}>Close shift</Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        isOpen={checkingOut}
        title="End your shift?"
        description={ownOpen ? `You checked in ${formatDuration(ownOpen.punchInTime)} ago.` : undefined}
        confirmLabel="Check out"
        busy={checkOut.isPending}
        error={error}
        onClose={() => setCheckingOut(false)}
        onConfirm={() => checkOut.mutate()}
      />
      <ReasonDialog
        isOpen={!!closing}
        title={`Close ${closing?.staffName ?? ''}'s shift?`}
        description="Use this when someone left without checking out. The note is saved on the record and in the audit log."
        confirmLabel="Close shift"
        busy={close.isPending}
        error={error}
        onClose={() => setClosing(null)}
        onConfirm={(reason) => closing && close.mutate({ id: rid(closing), reason })}
      />
    </section>
  );
}
