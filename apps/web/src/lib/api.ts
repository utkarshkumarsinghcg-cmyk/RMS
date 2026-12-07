import { formatPaise as baseFormatPaise } from '@rms/constants';

let activeCurrencyCode = 'INR';

export function setDefaultCurrency(currency?: string) {
  if (currency && currency.trim()) {
    activeCurrencyCode = currency.trim().toUpperCase();
  }
}

export function formatPaise(
  paise: number,
  options?: { showZeroDecimals?: boolean; currency?: string }
): string {
  return baseFormatPaise(paise, {
    ...options,
    currency: options?.currency || activeCurrencyCode,
  });
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let refreshPromise: Promise<boolean> | null = null;

async function attemptSessionRefresh(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch('/api/v1/auth/refresh', {
          method: 'POST',
          credentials: 'include',
        });
        return res.ok;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

function normalizeApiUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  if (path.startsWith('/api/v1')) {
    return path;
  }
  return `/api/v1${path.startsWith('/') ? path : `/${path}`}`;
}

export async function apiFetch<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const url = normalizeApiUrl(path);
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const exec = () =>
    fetch(url, {
      ...init,
      headers,
      credentials: 'include',
    });

  let res = await exec();

  const isAuthEndpoint =
    url.includes('/auth/login') ||
    url.includes('/auth/refresh') ||
    url.includes('/auth/logout');

  if (res.status === 401 && !isAuthEndpoint) {
    const refreshed = await attemptSessionRefresh();
    if (refreshed) {
      res = await exec();
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('rms:auth-expired'));
    }
  }

  let payload: any = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await res.json();
  } else {
    const text = await res.text();
    payload = text ? { message: text } : null;
  }

  if (!res.ok || (payload && payload.success === false)) {
    const errObj = payload?.error || {};
    throw new ApiClientError(
      res.status,
      errObj.code || 'REQUEST_FAILED',
      errObj.message || payload?.message || `Request failed (${res.status})`,
      errObj.details
    );
  }

  return (payload && 'data' in payload ? payload.data : payload) as T;
}
