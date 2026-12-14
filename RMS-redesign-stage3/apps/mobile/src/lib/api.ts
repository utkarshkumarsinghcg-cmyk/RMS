import { Platform, NativeModules } from 'react-native';
import { Storage } from './storage';
import { loginSchema } from '@rms/validators';
import { ApiResponse, ApiErrorResponse, AuthScope, User } from '@rms/types';

export interface MobileLoginResponse {
  user: User;
  scope: AuthScope;
  tokens: {
    accessToken: string;
    refreshToken: string;
  };
}

export interface MobileMeResponse {
  user: User;
  scope: AuthScope;
  business: {
    id: string;
    name: string;
    usageType?: string;
    currency: string;
    timezone: string;
    taxSettings?: any;
    modules?: any;
    branding?: {
      tagline?: string;
      logoUrl?: string;
      primaryColor?: string;
      receiptFooter?: string;
    };
    features?: {
      dineIn?: boolean;
      qsr?: boolean;
      qrOrdering?: boolean;
      kitchenDisplay?: boolean;
      reservations?: boolean;
      reports?: boolean;
    };
    kitchenStations?: { id: string; label: string }[];
  } | null;
  branches: {
    id: string;
    name: string;
    code: string;
    address: string;
  }[];
}

export interface SwitchBranchResponse {
  accessToken: string;
  activeBranchId: string;
  branch: {
    id: string;
    name: string;
    code: string;
    address: string;
  };
}

export class ApiError extends Error {
  public code: string;
  public details?: unknown;
  public status: number;

  constructor(message: string, status: number, code: string = 'API_ERROR', details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let onUnauthorizedCallback: (() => void) | null = null;

export function registerAuthFailureHandler(callback: () => void) {
  onUnauthorizedCallback = callback;
}

export async function getDefaultApiBaseUrl(): Promise<string> {
  const customUrl = await Storage.getApiUrl();
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  const candidate = customUrl || envUrl;

  if (candidate) {
    const normalized = candidate.trim().replace(/\/+$/, '');
    const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';
    if (!isDev && normalized.startsWith('http://')) {
      throw new ApiError('Production mobile API URL must use HTTPS', 0, 'INSECURE_API_URL');
    }
    return normalized;
  }

  // In development, auto-detect Metro host or fall back cleanly to emulator/localhost
  try {
    const scriptURL = NativeModules.SourceCode?.scriptURL;
    if (scriptURL) {
      const address = scriptURL.split('://')[1]?.split('/')[0];
      const host = address?.split(':')[0];
      if (host && host !== 'localhost' && host !== '127.0.0.1') {
        return `http://${host}:5000`;
      }
    }
  } catch {
    // ignore
  }

  return Platform.OS === 'android' ? 'http://10.0.2.2:5000' : 'http://localhost:5000';
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  isRetry: boolean = false
): Promise<T> {
  const baseUrl = await getDefaultApiBaseUrl();
  const url = `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(options.headers as Record<string, string>),
  };

  const token = await Storage.getAccessToken();
  if (token && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const activeBranchId = await Storage.getActiveBranchId();
  if (activeBranchId && !headers['x-branch-id']) {
    headers['x-branch-id'] = activeBranchId;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch (netErr: any) {
    throw new ApiError(
      `Cannot connect to server at ${baseUrl}. Please verify Wi-Fi / IP connection.`,
      0,
      'NETWORK_ERROR',
      netErr?.message
    );
  }

  // Handle 401 and attempt automatic token refresh
  if (response.status === 401 && !isRetry && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/refresh')) {
    const refreshToken = await Storage.getRefreshToken();
    if (refreshToken) {
      try {
        const refreshRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });

        if (refreshRes.ok) {
          const refreshData: ApiResponse<{ accessToken: string; refreshToken?: string }> = await refreshRes.json();
          if (refreshData.success && refreshData.data?.accessToken) {
            await Storage.setAccessToken(refreshData.data.accessToken);
            if (refreshData.data.refreshToken) {
              await Storage.setRefreshToken(refreshData.data.refreshToken);
            }
            return request<T>(endpoint, options, true);
          }
        }
      } catch {
        // Refresh failed, proceed to logout
      }
    }

    await Storage.clearAuth();
    if (onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
  }

  let json: ApiResponse<T> | ApiErrorResponse;
  try {
    json = await response.json();
  } catch {
    throw new ApiError('Invalid response received from server', response.status, 'INVALID_RESPONSE');
  }

  if (!response.ok || !json.success) {
    const errorPayload = !json.success ? (json as ApiErrorResponse).error : undefined;
    const errCode = errorPayload?.code || 'REQUEST_FAILED';
    const errMsg = errorPayload?.message || `Request failed with status ${response.status}`;
    throw new ApiError(errMsg, response.status, errCode, errorPayload?.details);
  }

  return (json as ApiResponse<T>).data;
}

export const MobileApi = {
  async login(payload: unknown): Promise<MobileLoginResponse> {
    const parsed = loginSchema.parse(payload);
    const data = await request<MobileLoginResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify(parsed),
    });

    if (data.tokens) {
      await Storage.setAccessToken(data.tokens.accessToken);
      await Storage.setRefreshToken(data.tokens.refreshToken);
      if (data.scope.activeBranchId) {
        await Storage.setActiveBranchId(data.scope.activeBranchId);
      }
    }

    return data;
  },

  async getMe(): Promise<MobileMeResponse> {
    return request<MobileMeResponse>('/api/v1/auth/me', {
      method: 'GET',
    });
  },

  async switchBranch(branchId: string): Promise<SwitchBranchResponse> {
    const data = await request<SwitchBranchResponse>('/api/v1/auth/switch-branch', {
      method: 'POST',
      body: JSON.stringify({ branchId }),
    });

    if (data.accessToken) {
      await Storage.setAccessToken(data.accessToken);
    }
    if (data.activeBranchId) {
      await Storage.setActiveBranchId(data.activeBranchId);
    }

    return data;
  },

  async logout(): Promise<void> {
    try {
      await request('/api/v1/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network error on logout
    } finally {
      await Storage.clearAuth();
    }
  },

  async getTables(): Promise<any[]> {
    return request<any[]>('/api/v1/tables', { method: 'GET' });
  },

  async getTableById(id: string): Promise<any> {
    return request<any>(`/api/v1/tables/${id}`, { method: 'GET' });
  },

  async updateTableStatus(id: string, status: string): Promise<any> {
    return request<any>(`/api/v1/tables/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  async getOrderingMenu(): Promise<any[]> {
    return request<any[]>('/api/v1/menu/ordering', { method: 'GET' });
  },

  async getCategories(): Promise<any[]> {
    return request<any[]>('/api/v1/menu/categories', { method: 'GET' });
  },

  async getOrders(query?: { tableId?: string; status?: string }): Promise<any[]> {
    const params = new URLSearchParams();
    if (query?.tableId) params.append('tableId', query.tableId);
    if (query?.status) params.append('status', query.status);
    const qs = params.toString();
    const res = await request<any>(`/api/v1/orders${qs ? `?${qs}` : ''}`, { method: 'GET' });
    return Array.isArray(res) ? res : res?.orders || [];
  },

  async getOrderById(id: string): Promise<any> {
    return request<any>(`/api/v1/orders/${id}`, { method: 'GET' });
  },

  async createOrder(payload: any): Promise<any> {
    return request<any>('/api/v1/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getKotTickets(): Promise<any[]> {
    return request<any[]>('/api/v1/kitchen/tickets', { method: 'GET' });
  },

  async getInvoices(query?: { orderId?: string; status?: string }): Promise<any[]> {
    const params = new URLSearchParams();
    if (query?.orderId) params.append('orderId', query.orderId);
    if (query?.status) params.append('status', query.status);
    const qs = params.toString();
    const res = await request<any>(`/api/v1/invoices${qs ? `?${qs}` : ''}`, { method: 'GET' });
    return Array.isArray(res) ? res : res?.invoices || [];
  },

  async getInvoiceById(id: string): Promise<any> {
    return request<any>(`/api/v1/invoices/${id}`, { method: 'GET' });
  },

  async checkoutOrder(orderId: string, payload?: { notes?: string }): Promise<any> {
    return request<any>(`/api/v1/invoices/checkout/${orderId}`, {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    });
  },

  async checkInAttendance(payload: {
    branchId?: string;
    photoUrl?: string;
    location?: {
      address?: string;
      latitude?: number;
      longitude?: number;
    };
    notes?: string;
  }): Promise<any> {
    return request<any>('/api/v1/staff/attendance/check-in', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getAttendanceList(): Promise<any[]> {
    return request<any[]>('/api/v1/staff/attendance', { method: 'GET' });
  },
};
