import express, { Express, Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { createApp } from './app';
import { connectDatabase } from './config/database';

const app = createApp();
const handler: Express = express();
let connectPromise: Promise<unknown> | null = null;

handler.use(async (req: Request, _res: Response, next: NextFunction) => {
  const isHealth = req.path === '/health' || req.path === '/api/v1/health';
  try {
    if (mongoose.connection.readyState !== 1) {
      if (!connectPromise) {
        connectPromise = connectDatabase().finally(() => {
          connectPromise = null;
        });
      }
      await connectPromise;
    }
    next();
  } catch (err) {
    if (isHealth) {
      next();
    } else {
      next(err);
    }
  }
});

handler.use(app);

export default handler;
