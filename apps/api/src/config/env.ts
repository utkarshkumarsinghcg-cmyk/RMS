import { z } from 'zod';
import dotenv from 'dotenv';

// Load .env from process.cwd() or root
dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/rms_dev'),
  JWT_SECRET: z.string().min(16).default('supersecret_dev_key_at_least_32_characters_long_for_security'),
  JWT_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_SECRET: z.string().min(16).default('supersecret_refresh_dev_key_32_chars_minimum'),
  REFRESH_TOKEN_EXPIRES_IN: z.string().default('7d'),
  ALLOWED_ORIGINS: z.string().default('http://localhost:3000,http://localhost:3001,http://localhost:8081'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000), // 15 mins
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100), // 100 requests per window
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables configuration:');
  console.error(parsed.error.format());
  throw new Error('Invalid environment variables configuration');
}

export const env = parsed.data;

export const allowedOrigins = env.ALLOWED_ORIGINS.split(',').map((origin) => origin.trim());
