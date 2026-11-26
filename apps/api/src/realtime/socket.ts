import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { allowedOrigins } from '../config/env';

let io: SocketIOServer | null = null;

export function initSocketServer(server: HttpServer): SocketIOServer {
  io = new SocketIOServer(server, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    // Room authorization and connection logs
    socket.on('disconnect', () => {
      // Disconnection handling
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
