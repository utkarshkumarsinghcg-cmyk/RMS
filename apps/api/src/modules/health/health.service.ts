import { getDatabaseState, isDatabaseConnected } from '../../config/database';
import { env } from '../../config/env';

export interface HealthStatus {
  status: 'ok' | 'degraded' | 'down';
  timestamp: string;
  uptimeSeconds: number;
  environment: string;
  database: {
    connected: boolean;
    state: string;
  };
  memoryUsageMb: {
    heapUsed: number;
    heapTotal: number;
    rss: number;
  };
}

export class HealthService {
  public static getHealth(): HealthStatus {
    const dbState = getDatabaseState();
    const isDbUp = isDatabaseConnected();
    const mem = process.memoryUsage();

    return {
      status: isDbUp ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      environment: env.NODE_ENV,
      database: {
        connected: isDbUp,
        state: dbState.status,
      },
      memoryUsageMb: {
        heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
        heapTotal: Math.round(mem.heapTotal / 1024 / 1024),
        rss: Math.round(mem.rss / 1024 / 1024),
      },
    };
  }
}
