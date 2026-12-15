import { describe, it, expect } from 'vitest';
import { envSchema } from '../../src/config/env';

describe('Environment Validation (envSchema)', () => {
  it('allows development defaults in non-production environments', () => {
    const res = envSchema.safeParse({ NODE_ENV: 'development' });
    expect(res.success).toBe(true);
  });

  it('fails fast in production if default or short JWT secrets are used', () => {
    const res = envSchema.safeParse({
      NODE_ENV: 'production',
      PORT: '5000',
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      const paths = res.error.issues.map((i) => i.path.join('.'));
      expect(paths).toContain('JWT_SECRET');
      expect(paths).toContain('REFRESH_TOKEN_SECRET');
    }
  });

  it('rejects identical JWT_SECRET and REFRESH_TOKEN_SECRET in production', () => {
    const sameSecret = 'a_very_strong_random_secret_over_32_characters_long';
    const res = envSchema.safeParse({
      NODE_ENV: 'production',
      JWT_SECRET: sameSecret,
      REFRESH_TOKEN_SECRET: sameSecret,
    });
    expect(res.success).toBe(false);
  });

  it('passes in production when distinct strong secrets and env vars are provided', () => {
    const prevMongo = process.env.MONGODB_URI;
    const prevOrigins = process.env.ALLOWED_ORIGINS;
    process.env.MONGODB_URI = 'mongodb+srv://cluster.example.com/rms_prod';
    process.env.ALLOWED_ORIGINS = 'https://app.rms.example.com';

    try {
      const res = envSchema.safeParse({
        NODE_ENV: 'production',
        MONGODB_URI: process.env.MONGODB_URI,
        ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
        JWT_SECRET: 'prod_jwt_secret_distinct_and_more_than_32_chars_111',
        REFRESH_TOKEN_SECRET: 'prod_refresh_secret_distinct_and_more_than_32_chars_222',
      });
      expect(res.success).toBe(true);
    } finally {
      if (prevMongo === undefined) delete process.env.MONGODB_URI;
      else process.env.MONGODB_URI = prevMongo;
      if (prevOrigins === undefined) delete process.env.ALLOWED_ORIGINS;
      else process.env.ALLOWED_ORIGINS = prevOrigins;
    }
  });
});
