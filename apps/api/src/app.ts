import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { allowedOrigins, env } from './config/env';
import { globalRateLimiter } from './middleware/rateLimiter';
import { errorHandler } from './middleware/errors';
import { healthRouter } from './modules/health/health.routes';

export function createApp(): Express {
  const app: Express = express();

  // 1. Security & Body Parsers
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (e.g. mobile apps or curl) or in allowedOrigins
        if (!origin || allowedOrigins.includes(origin) || env.NODE_ENV === 'development') {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} not allowed by CORS`));
        }
      },
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // 2. Request Logging
  if (env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  // 3. Rate Limiting (exempt in test environment)
  if (env.NODE_ENV !== 'test') {
    app.use(globalRateLimiter);
  }

  // 4. Routes
  app.use(healthRouter);

  // Test-only route to verify centralized error handling
  if (env.NODE_ENV === 'test') {
    app.get('/test-error', () => {
      throw new Error('Test internal error');
    });
  }

  // 5. Centralized Error Handler
  app.use(errorHandler);

  return app;
}
