import { z } from 'zod';
import dotenv from 'dotenv';

// Load .env from process.cwd() or root
dotenv.config();

const KNOWN_DEV_JWT = 'supersecret_dev_key_at_least_32_characters_long_for_security';
const KNOWN_DEV_REFRESH = 'supersecret_refresh_dev_key_32_chars_minimum';
const KNOWN_WEAK_SECRETS = new Set([
  KNOWN_DEV_JWT,
  KNOWN_DEV_REFRESH,
  'supersecret_change_me_in_production_at_least_32_characters_long',
  'supersecret_refresh_change_me_in_production_32_chars',
]);

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    MONGODB_URI: z.string().min(1).default('mongodb://localhost:27017/rms_dev'),
    JWT_SECRET: z.string().min(16).default(KNOWN_DEV_JWT),
    JWT_EXPIRES_IN: z.string().default('15m'),
    REFRESH_TOKEN_SECRET: z.string().min(16).default(KNOWN_DEV_REFRESH),
    REFRESH_TOKEN_SECRET_OPTIONAL: z.string().optional(),
    REFRESH_TOKEN_EXPIRES_IN: z.string().default('7d'),
    ALLOWED_ORIGINS: z
      .string()
      .default('http://localhost:3000,http://localhost:3001,http://localhost:8081'),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
    /** Public web origin used to build links in emails (invite, password reset). */
    APP_URL: z.string().min(1).default('http://localhost:3000'),
    /** A discount above this % of the order subtotal needs `orders.discount.approve`. */
    DISCOUNT_APPROVAL_THRESHOLD_PERCENT: z.coerce.number().min(0).max(100).default(10),
    /** `console` (default) never sends mail; `smtp` delivers via SMTP. */
    EMAIL_TRANSPORT: z.enum(['console', 'smtp']).default('console'),
    /** Dev-only opt-in: print email links to the server console. Ignored in production. */
    EMAIL_CONSOLE_SHOW_LINKS: z.enum(['true', 'false']).default('false'),
    EMAIL_FROM: z.string().optional(),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_SECURE: z.enum(['true', 'false']).default('false'),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.EMAIL_TRANSPORT === 'smtp') {
      if (!data.SMTP_HOST) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['SMTP_HOST'], message: 'SMTP_HOST is required when EMAIL_TRANSPORT=smtp' });
      }
      if (!data.EMAIL_FROM) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['EMAIL_FROM'], message: 'EMAIL_FROM is required when EMAIL_TRANSPORT=smtp' });
      }
    }
    if (data.NODE_ENV === 'production') {
      if (data.JWT_SECRET.length < 32 || KNOWN_WEAK_SECRETS.has(data.JWT_SECRET)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message: 'Production JWT_SECRET must be at least 32 characters and not a default dev secret',
        });
      }
      if (data.REFRESH_TOKEN_SECRET.length < 32 || KNOWN_WEAK_SECRETS.has(data.REFRESH_TOKEN_SECRET)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['REFRESH_TOKEN_SECRET'],
          message: 'Production REFRESH_TOKEN_SECRET must be at least 32 characters and not a default dev secret',
        });
      }
      if (data.JWT_SECRET === data.REFRESH_TOKEN_SECRET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['REFRESH_TOKEN_SECRET'],
          message: 'JWT_SECRET and REFRESH_TOKEN_SECRET must be distinct in production',
        });
      }
      if (!process.env.MONGODB_URI && data.MONGODB_URI === 'mongodb://localhost:27017/rms_dev') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MONGODB_URI'],
          message: 'Production MONGODB_URI must be explicitly configured',
        });
      }
      if (!process.env.ALLOWED_ORIGINS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['ALLOWED_ORIGINS'],
          message: 'Production ALLOWED_ORIGINS must be explicitly configured',
        });
      }
    }
  });

export function parseEnv(source: Record<string, string | undefined> = process.env) {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    console.error('Invalid environment variables configuration:', parsed.error.format());
    throw new Error('Invalid environment variables configuration');
  }
  return parsed.data;
}

export const env = parseEnv(process.env);

export const allowedOrigins = env.ALLOWED_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean);
