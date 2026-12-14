import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import { SocketEvents, KotStatus, OrderStatus } from '@rms/constants';
import { getDefaultApiBaseUrl } from '../lib/api';
import { Storage } from '../lib/storage';

export interface WaiterNotification {
  id: string;
  title: string;
  message: string;
  type: 'KOT_READY' | 'ORDER_UPDATE' | 'TABLE_UPDATE' | 'GENERAL';
  read: boolean;
  createdAt: string;
  metadata?: {
    orderId?: string;
    tableId?: string;
    ticketNumber?: string;
    status?: string;
    [key: string]: any;
  };
}

export interface SocketContextValue {
  socket: Socket | null;
  isConnected: boolean;
  isConnecting: boolean;
  connectionError: string | null;
  notifications: WaiterNotification[];
  unreadCount: number;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearNotifications: () => void;
  reconnect: () => void;
}

const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { user, scope, business, activeBranch, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<WaiterNotification[]>([]);

  const socketRef = useRef<Socket | null>(null);

  const addNotification = useCallback((notif: Omit<WaiterNotification, 'id' | 'read' | 'createdAt'>) => {
    const newEntry: WaiterNotification = {
      ...notif,
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      read: false,
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [newEntry, ...prev]);
  }, []);

  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const initSocket = useCallback(async () => {
    const businessId = scope?.businessId || business?.id;
    const token = await Storage.getAccessToken();

    if (!isAuthenticated || !token || !activeBranch?.id || !businessId) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocket(null);
        setIsConnected(false);
      }
      return;
    }

    try {
      setIsConnecting(true);
      setConnectionError(null);

      const serverUrl = await getDefaultApiBaseUrl();

      // Clean existing connection
      if (socketRef.current) {
        socketRef.current.disconnect();
      }

      console.log(`[Socket Mobile] Connecting to ${serverUrl}...`);
      const s = io(serverUrl, {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 2000,
        timeout: 10000,
      });

      socketRef.current = s;
      setSocket(s);

      s.on('connect', () => {
        console.log(`[Socket Mobile] Connected successfully (ID: ${s.id})`);
        setIsConnected(true);
        setIsConnecting(false);
        setConnectionError(null);

        // Join Waiter Room for active branch
        const waiterRoom = `business:${businessId}:branch:${activeBranch.id}:waiters`;
        s.emit('join_room', waiterRoom, (ack: any) => {
          if (ack?.success) {
            console.log(`[Socket Mobile] Joined authorized room: ${waiterRoom}`);
          } else {
            console.warn(`[Socket Mobile] Failed to join ${waiterRoom}:`, ack?.error);
          }
        });

        // Join Floor Room for table updates
        const floorRoom = `business:${businessId}:branch:${activeBranch.id}:floor`;
        s.emit('join_room', floorRoom, (ack: any) => {
          if (ack?.success) {
            console.log(`[Socket Mobile] Joined authorized room: ${floorRoom}`);
          }
        });

        // Invalidate queries to catch up on reconnect
        queryClient.invalidateQueries({ queryKey: ['tables', activeBranch.id] });
        queryClient.invalidateQueries({ queryKey: ['orders'] });
        queryClient.invalidateQueries({ queryKey: ['kitchen-tickets'] });
      });

      s.on('disconnect', (reason) => {
        console.log(`[Socket Mobile] Disconnected: ${reason}`);
        setIsConnected(false);
      });

      s.on('connect_error', (err) => {
        console.warn(`[Socket Mobile] Connection Error: ${err.message}`);
        setIsConnecting(false);
        setIsConnected(false);
        setConnectionError(err.message);
      });

      // 1. Kitchen Ticket Status Changed (e.g. READY for pickup)
      s.on(SocketEvents.KITCHEN_TICKET_STATUS_CHANGED, (payload: any) => {
        console.log('[Socket Mobile] KITCHEN_TICKET_STATUS_CHANGED:', payload);

        // Trigger immediate query refreshes
        queryClient.invalidateQueries({ queryKey: ['kitchen-tickets'] });
        queryClient.invalidateQueries({ queryKey: ['orders'] });
        if (payload?.orderId) {
          queryClient.invalidateQueries({ queryKey: ['order', payload.orderId] });
        }

        // If ticket is marked READY, alert the waiter
        if (payload?.status === KotStatus.READY || payload?.status === 'ready') {
          const entityId = payload?.id || payload?._id;
          const station = payload?.station ? `[${payload.station}] ` : '';
          const ticketNum = payload?.ticketNumber || entityId?.slice(-4) || 'KOT';
          const tableNum = payload?.tableNumber ? `Table ${payload.tableNumber}` : 'Order';

          addNotification({
            title: `🍽️ Food Ready: ${tableNum}`,
            message: `${station}Ticket #${ticketNum} is READY for table service.`,
            type: 'KOT_READY',
            metadata: {
              orderId: payload?.orderId,
              ticketNumber: payload?.ticketNumber,
              tableNumber: payload?.tableNumber,
              status: KotStatus.READY,
            },
          });
        }
      });

      // 2. Order Updated (Status changes e.g. Preparing -> Ready -> Served)
      s.on(SocketEvents.ORDER_UPDATED, (payload: any) => {
        console.log('[Socket Mobile] ORDER_UPDATED:', payload);
        const orderId = payload?.id || payload?._id;
        queryClient.invalidateQueries({ queryKey: ['orders'] });
        queryClient.invalidateQueries({ queryKey: ['tables', activeBranch.id] });
        if (orderId) {
          queryClient.invalidateQueries({ queryKey: ['order', orderId] });
        }

        if (payload?.status === OrderStatus.READY || payload?.status === 'ready') {
          addNotification({
            title: `✅ Order Ready: #${payload?.orderNumber || orderId?.slice(-4)}`,
            message: 'All kitchen tickets for this order are completed and ready to serve!',
            type: 'ORDER_UPDATE',
            metadata: {
              orderId,
              orderNumber: payload?.orderNumber,
              status: payload?.status,
            },
          });
        }
      });

      // 3. Order Created
      s.on(SocketEvents.ORDER_CREATED, (payload: any) => {
        console.log('[Socket Mobile] ORDER_CREATED:', payload);
        queryClient.invalidateQueries({ queryKey: ['orders'] });
        queryClient.invalidateQueries({ queryKey: ['tables', activeBranch.id] });
        if (payload?.tableId) {
          queryClient.invalidateQueries({ queryKey: ['table', payload.tableId] });
        }
      });

      // 4. Table Status Changed
      s.on(SocketEvents.TABLE_STATUS_CHANGED, (payload: any) => {
        console.log('[Socket Mobile] TABLE_STATUS_CHANGED:', payload);
        const tableId = payload?.id || payload?._id;
        queryClient.invalidateQueries({ queryKey: ['tables', activeBranch.id] });
        if (tableId) {
          queryClient.invalidateQueries({ queryKey: ['table', tableId] });
        }

        if (payload?.status === 'bill_requested') {
          addNotification({
            title: `🧾 Bill Requested: Table ${payload?.number || ''}`,
            message: `Guests at Table ${payload?.number || ''} requested their bill checkout.`,
            type: 'TABLE_UPDATE',
            metadata: {
              tableId,
              status: payload?.status,
            },
          });
        }
      });

      // 5. General System Notifications
      s.on(SocketEvents.NOTIFICATION_CREATED, (payload: any) => {
        if (payload?.message) {
          addNotification({
            title: payload?.title || 'Notice',
            message: payload.message,
            type: 'GENERAL',
            metadata: payload,
          });
        }
      });

    } catch (err: any) {
      console.warn('[Socket Mobile] Failed to initialize socket:', err);
      setIsConnecting(false);
      setConnectionError(err.message);
    }
  }, [isAuthenticated, activeBranch?.id, scope?.businessId, business?.id, queryClient, addNotification]);

  useEffect(() => {
    initSocket();
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [initSocket]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <SocketContext.Provider
      value={{
        socket,
        isConnected,
        isConnecting,
        connectionError,
        notifications,
        unreadCount,
        markAsRead,
        markAllAsRead,
        clearNotifications,
        reconnect: initSocket,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
}
