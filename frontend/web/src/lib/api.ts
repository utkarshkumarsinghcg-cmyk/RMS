export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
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
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  if (path.startsWith('/api/v1')) return path;
  return `/api/v1${path.startsWith('/') ? path : `/${path}`}`;
}

export function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    search.set(key, String(value));
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export async function apiFetch<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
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
      cache: 'no-store',
    });

  let res = await exec();

  const isAuthEndpoint =
    url.includes('/auth/login') ||
    url.includes('/auth/register') ||
    url.includes('/auth/refresh') ||
    url.includes('/auth/logout') ||
    url.includes('/auth/accept-invite');

  if (res.status === 401 && !isAuthEndpoint) {
    const refreshed = await attemptSessionRefresh();
    if (refreshed) {
      res = await exec();
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mise:auth-expired'));
    }
  }

  let payload: any = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await res.json().catch(() => null);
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

  if (payload && 'data' in payload) return payload.data as T;
  return payload as T;
}

export function listData<T>(res: T[] | { items?: T[] } | null | undefined): T[] {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.items)) return res.items;
  return [];
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    const details = error.details;
    if (Array.isArray(details) && details.length) {
      const first = details[0] as { message?: string; path?: string[] };
      if (first?.message) {
        const field = first.path?.filter?.(Boolean).join('.');
        return field ? `${field}: ${first.message}` : first.message;
      }
    }
    if (typeof details === 'string' && details.trim()) return details;
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}

export const api = {
  get: <T>(path: string) => apiFetch<T>(path),
  post: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
  patch: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, { method: 'PATCH', body: body === undefined ? undefined : JSON.stringify(body) }),
  put: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, { method: 'PUT', body: body === undefined ? undefined : JSON.stringify(body) }),
  delete: <T>(path: string) => apiFetch<T>(path, { method: 'DELETE' }),
};
