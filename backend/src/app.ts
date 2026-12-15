import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import crypto from 'crypto';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { allowedOrigins, env } from './config/env';
import { connectDatabase } from './config/database';
import { globalRateLimiter } from './middleware/rateLimiter';
import { errorHandler } from './middleware/errors';
import { healthRouter } from './modules/health/health.routes';
import { authRouter } from './modules/auth/auth.routes';
import { branchRouter } from './modules/branch/branch.routes';
import { businessRouter } from './modules/business/business.routes';
import { staffRouter } from './modules/staff/staff.routes';
import { menuRouter } from './modules/menu/menu.routes';
import { tableRouter } from './modules/table/table.routes';
import { orderRouter } from './modules/order/order.routes';
import { modifierRouter } from './modules/modifier/modifier.routes';
import { kotRouter } from './modules/kot/kot.routes';
import { billingRouter } from './modules/billing/billing.routes';
import { reportRouter } from './modules/report/report.routes';
import { hotelRouter } from './modules/hotel/hotel.routes';
import { auditRouter } from './modules/audit/audit.routes';
import { publicRouter } from './modules/public/public.routes';
import { authenticate, requirePermission } from './middleware/auth';
import { Permissions } from '@rms/constants';

export function createApp(): Express {
  const app: Express = express();
  app.set('trust proxy', 1);

  // 1. Security & Body Parsers
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || env.NODE_ENV === 'development') {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} not allowed by CORS`));
        }
      },
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // 2. Request Logging
  if (env.NODE_ENV !== 'test') {
    app.use((req, res, next) => {
      const headerId = req.header('x-request-id');
      const requestId = headerId && headerId.trim() ? headerId.trim() : crypto.randomUUID();
      (req as any).requestId = requestId;
      res.setHeader('x-request-id', requestId);
      next();
    });
    morgan.token('request-id', (req) => (req as any).requestId || '-');
    app.use(morgan(':method :url :status :res[content-length] - :response-time ms req_id=:request-id'));
  }

  // 3. Rate Limiting (exempt in test environment)
  if (env.NODE_ENV !== 'test') {
    app.use(globalRateLimiter);
  }

  // 4. Routes
  app.use(healthRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/businesses', businessRouter);
  app.use('/api/v1/branches', branchRouter);
  app.use('/api/v1/staff', staffRouter);
  app.use('/api/v1/menu', menuRouter);
  app.use('/api/v1/tables', tableRouter);
  app.use('/api/v1/orders', orderRouter);
  app.use('/api/v1/modifiers', modifierRouter);
  app.use('/api/v1/kitchen/tickets', kotRouter);
  app.use('/api/v1/invoices', billingRouter);
  app.use('/api/v1/reports', reportRouter);
  app.use('/api/v1/hotel', hotelRouter);
  app.use('/api/v1/audit-logs', auditRouter);
  app.use('/api/v1/public', publicRouter);

  // Test-only routes
  if (env.NODE_ENV === 'test') {
    app.get('/test-error', () => {
      throw new Error('Test internal error');
    });
    app.get(
      '/api/v1/test-protected',
      authenticate,
      requirePermission(Permissions.BUSINESS_UPDATE),
      (req, res) => {
        res.json({ success: true, scope: req.authScope });
      }
    );
  }

  // 5. Centralized Error Handler
  app.use(errorHandler);

  return app;
}

let lazyVercelApp: Express | null = null;
let vercelDbConnectPromise: Promise<unknown> | null = null;

export default async function handler(req: express.Request, res: express.Response): Promise<void> {
  const isHealth = req.path === '/health' || req.path === '/api/v1/health';
  try {
    if (mongoose.connection.readyState !== 1) {
      if (!vercelDbConnectPromise) {
        vercelDbConnectPromise = connectDatabase().finally(() => {
          vercelDbConnectPromise = null;
        });
      }
      await vercelDbConnectPromise;
    }
  } catch (err) {
    if (!isHealth) {
      res.status(503).json({
        success: false,
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message: err instanceof Error ? err.message : 'Unable to connect to database',
        },
      });
      return;
    }
  }

  if (!lazyVercelApp) {
    lazyVercelApp = createApp();
  }
  lazyVercelApp(req, res);
}
