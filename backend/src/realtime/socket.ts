import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import mongoose from 'mongoose';
import { allowedOrigins } from '../config/env';
import { verifyAccessToken, TokenPayload } from '../utils/token';
import { UserModel } from '../models/User.model';
import { MembershipModel } from '../models/Membership.model';
import { SystemRoles } from '@rms/constants';

export interface AuthenticatedSocket extends Socket {
  data: {
    user?: TokenPayload & { branchIds: string[] };
  };
}

const ALLOWED_SOCKET_SCOPES = new Set([
  'orders',
  'kitchen',
  'tables',
  'floor',
  'waiter',
  'dashboard',
  'hotel',
  'housekeeping',
  'reservations',
]);

let io: SocketIOServer | null = null;

export function initSocketServer(server: HttpServer): SocketIOServer {
  io = new SocketIOServer(server, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  // Socket Authentication Middleware (verifies JWT signature, tokenVersion, active user & active membership)
  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '') ||
        (socket.handshake.headers?.cookie?.match(/access_token=([^;]+)/) || [])[1];

      if (!token) {
        return next(new Error('Authentication token required for Socket connection'));
      }

      const decoded = verifyAccessToken(token);

      if (mongoose.connection.readyState === 1) {
        const user = await UserModel.findById(decoded.userId).select('isActive tokenVersion');
        if (!user || user.isActive === false) {
          return next(new Error('Account is suspended or inactive'));
        }
        if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
          return next(new Error('Socket session has been revoked'));
        }

        const membership = await MembershipModel.findOne({
          userId: decoded.userId,
          businessId: decoded.businessId,
          status: 'active',
        });

        if (!membership) {
          return next(new Error('No active business membership for socket session'));
        }

        const branchIds = (membership.assignedBranchIds || []).map((id: any) => id.toString());
        socket.data.user = {
          ...decoded,
          role: membership.role,
          branchIds,
        };
      } else {
        socket.data.user = {
          ...decoded,
          branchIds: decoded.activeBranchId ? [decoded.activeBranchId] : [],
        };
      }
      next();
    } catch (err: any) {
      next(new Error(`Socket authentication failed: ${err.message}`));
    }
  });

  io.on('connection', (socket: AuthenticatedSocket) => {
    const user = socket.data.user;
    console.log(`[Socket.IO] Client connected: ${socket.id} (User: ${user?.userId}, Business: ${user?.businessId})`);

    // Room Authorization handler
    // Expected Room Format: business:{businessId}:branch:{branchId}:{scope}
    socket.on('join_room', (roomName: string, ack?: (res: { success: boolean; error?: string }) => void) => {
      try {
        if (!user || !user.businessId) {
          if (ack) ack({ success: false, error: 'Unauthenticated socket session' });
          return;
        }

        const parts = roomName.split(':');
        if (parts.length === 5 && parts[0] === 'business' && parts[2] === 'branch') {
          const roomBusinessId = parts[1];
          const roomBranchId = parts[3];
          const roomScope = parts[4];

          if (!ALLOWED_SOCKET_SCOPES.has(roomScope)) {
            if (ack) ack({ success: false, error: 'Unauthorized: Unknown room scope' });
            return;
          }

          // Cross-tenant check: Socket can only join rooms belonging to its verified businessId
          if (roomBusinessId !== user.businessId) {
            console.warn(`[Socket.IO Security Alert] Socket ${socket.id} attempted to join unauthorized business room: ${roomName}`);
            if (ack) ack({ success: false, error: 'Unauthorized: Cannot join room of another business' });
            return;
          }

          // Assigned branch check against verified DB membership
          if (
            user.role !== SystemRoles.OWNER &&
            user.role !== SystemRoles.PLATFORM_ADMIN &&
            !user.branchIds.includes(roomBranchId)
          ) {
            if (ack) ack({ success: false, error: 'Unauthorized: Cannot join unassigned branch room' });
            return;
          }

          socket.join(roomName);
          console.log(`[Socket.IO] Socket ${socket.id} joined room: ${roomName}`);
          if (ack) ack({ success: true });
          return;
        }

        // Invalid room format
        if (ack) ack({ success: false, error: 'Invalid room format' });
      } catch (err: any) {
        if (ack) ack({ success: false, error: err.message });
      }
    });

    socket.on('leave_room', (roomName: string) => {
      socket.leave(roomName);
    });

    socket.on('disconnect', () => {
      console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
    });
  });

  return io;
}

export function getSocketServer(): SocketIOServer {
  if (!io) {
    throw new Error('Socket.IO server not initialized');
  }
  return io;
}

/**
 * Persist First, Emit Second helper
 */
export function emitToBranchRoom(
  businessId: string,
  branchId: string,
  scope: 'floor' | 'kitchen' | 'waiters' | 'hotel',
  event: string,
  data: unknown
): void {
  if (!io) return;
  const roomName = `business:${businessId}:branch:${branchId}:${scope}`;
  io.to(roomName).emit(event, data);
}
