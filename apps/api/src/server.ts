import http from 'http';
import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { Server as SocketIOServer } from 'socket.io';
import { ApiResponse, ApiErrorResponse } from '@rms/types';

const app: Express = express();
const server = http.createServer(app);

// Middleware
app.use(helmet());
app.use(cors({
  origin: (_origin, callback) => {
    // Development fallback
    callback(null, true);
  },
  credentials: true,
}));
app.use(express.json());
app.use(morgan('dev'));

// Health check endpoint
app.get('/health', (_req: Request, res: Response<ApiResponse<{ status: string; timestamp: string }>>) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  });
});

app.get('/api/v1/health', (_req: Request, res: Response<ApiResponse<{ status: string; timestamp: string }>>) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  });
});

// Centralized error handler using standard shape: { code, message, details }
app.use((err: Error, _req: Request, res: Response<ApiErrorResponse>, _next: NextFunction) => {
  console.error('[API Error]:', err);
  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: err.message || 'An unexpected internal error occurred',
    },
  });
});

// Realtime Socket.IO initialization
const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
  },
});

io.on('connection', (socket) => {
  console.log(`[Socket.IO] Client connected: ${socket.id}`);

  socket.on('disconnect', () => {
    console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 5000;

if (process.env.NODE_ENV !== 'test') {
  server.listen(PORT, () => {
    console.log(`🚀 RMS API Server running on port ${PORT}`);
  });
}

export { app, server, io };
