import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app';
import mongoose from 'mongoose';

describe('Health and System Endpoints Integration Tests', () => {
  const app = createApp();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('GET /api/v1/health returns 200 with DB status when connected', async () => {
    // Mock mongoose.connection.readyState = 1 (Connected)
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('success', true);
    expect(response.body.data).toHaveProperty('status', 'ok');
    expect(response.body.data.database).toEqual({
      connected: true,
      state: 'connected',
    });
    expect(response.body.data).toHaveProperty('uptimeSeconds');
    expect(response.body.data).toHaveProperty('environment', 'test');
    expect(response.body.data).toHaveProperty('memoryUsageMb');
  });

  it('GET /api/v1/health returns 503 degraded status when DB is disconnected', async () => {
    // Mock mongoose.connection.readyState = 0 (Disconnected)
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0);

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(503);
    expect(response.body).toHaveProperty('success', true);
    expect(response.body.data).toHaveProperty('status', 'degraded');
    expect(response.body.data.database).toEqual({
      connected: false,
      state: 'disconnected',
    });
  });

  it('Centralized error handler returns unified error shape { code, message, details }', async () => {
    const response = await request(app).get('/test-error');

    expect(response.status).toBe(500);
    expect(response.body).toHaveProperty('success', false);
    expect(response.body).toHaveProperty('error');
    expect(response.body.error).toHaveProperty('code', 'INTERNAL_SERVER_ERROR');
    expect(response.body.error).toHaveProperty('message', 'Test internal error');
  });
});
