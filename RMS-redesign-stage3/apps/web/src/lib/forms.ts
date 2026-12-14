import { ApiClientError } from '@/lib/api';

/** Map an API validation error (`details: [{ field, message }]`) onto form fields. */
export function fieldErrors(err: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (err instanceof ApiClientError && Array.isArray(err.details)) {
    for (const d of err.details as Array<{ field?: string; message?: string }>) {
      if (d?.field && d.message && !out[d.field]) out[d.field] = d.message;
    }
  }
  return out;
}

export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof ApiClientError) return err.message || fallback;
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}
