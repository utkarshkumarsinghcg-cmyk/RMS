'use client';

import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from '@/context/AuthContext';

export type RealtimeScope = 'floor' | 'kitchen' | 'waiters' | 'hotel';
export type RealtimeStatus = 'connecting' | 'live' | 'offline';

/**
 * Subscribe to branch rooms and run `onEvent` for each listed event.
 *
 * Realtime here is an *accelerator*, not the source of truth: callers should still keep a slow
 * polling refetch, so a blocked socket degrades to "a few seconds late" instead of "stale".
 * `status` drives the reconnecting banner.
 */
export interface RealtimeTarget {
  businessId?: string;
  branchId?: string;
}

/** Context-free core: pass the business and branch explicitly (used by the KDS, which has no AuthProvider). */
export function useRealtimeRooms(
  target: RealtimeTarget,
  scopes: RealtimeScope[],
  events: string[],
  onEvent: (event: string, payload: unknown) => void
): RealtimeStatus {
  const [status, setStatus] = useState<RealtimeStatus>('connecting');
  const handler = useRef(onEvent);
  handler.current = onEvent;

  const { businessId, branchId } = target;
  const scopeKey = scopes.join(',');
  const eventKey = events.join(',');

  useEffect(() => {
    const rooms = scopeKey.split(',').filter(Boolean);
    if (!businessId || !branchId || rooms.length === 0) return;
    const socket: Socket = io({ withCredentials: true, reconnectionDelayMax: 10_000 });
    const evs = eventKey.split(',').filter(Boolean);

    const join = () => {
      rooms.forEach((r) => socket.emit('join_room', `business:${businessId}:branch:${branchId}:${r}`));
    };
    socket.on('connect', () => {
      setStatus('live');
      join();
    });
    socket.on('disconnect', () => setStatus('offline'));
    socket.on('connect_error', () => setStatus('offline'));
    evs.forEach((e) => socket.on(e, (payload: unknown) => handler.current(e, payload)));

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [businessId, branchId, scopeKey, eventKey]);

  return status;
}

/** Dashboard screens: take the business and branch from the signed-in session. */
export function useRealtime(
  scopes: RealtimeScope[],
  events: string[],
  onEvent: (event: string, payload: unknown) => void
): RealtimeStatus {
  const { scope } = useAuth();
  return useRealtimeRooms({ businessId: scope?.businessId, branchId: scope?.activeBranchId }, scopes, events, onEvent);
}

import { SocketEvents } from '@rms/constants';

/** Event groups, built from the shared constants so a rename can't silently break a screen. */
export const HOTEL_EVENTS: string[] = [
  SocketEvents.ROOM_STATUS_CHANGED,
  SocketEvents.RESERVATION_CREATED,
  SocketEvents.RESERVATION_UPDATED,
  SocketEvents.RESERVATION_CHECKED_IN,
  SocketEvents.RESERVATION_CHECKED_OUT,
  SocketEvents.GUEST_CREATED,
  SocketEvents.HOUSEKEEPING_TASK_CREATED,
  SocketEvents.HOUSEKEEPING_TASK_UPDATED,
  SocketEvents.ROOM_FOLIO_UPDATED,
];
