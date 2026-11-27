import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const STORAGE_KEYS = {
  ACCESS_TOKEN: 'rms_access_token',
  REFRESH_TOKEN: 'rms_refresh_token',
  ACTIVE_BRANCH_ID: 'rms_active_branch_id',
  API_BASE_URL: 'rms_api_base_url',
} as const;

// In-memory fallback for environments where SecureStore is unavailable
const memoryFallback = new Map<string, string>();

async function getSecureItem(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
      return memoryFallback.get(key) || null;
    }
    return await SecureStore.getItemAsync(key);
  } catch {
    return memoryFallback.get(key) || null;
  }
}

async function setSecureItem(key: string, value: string): Promise<void> {
  try {
    memoryFallback.set(key, value);
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
      return;
    }
    await SecureStore.setItemAsync(key, value);
  } catch {
    memoryFallback.set(key, value);
  }
}

async function deleteSecureItem(key: string): Promise<void> {
  try {
    memoryFallback.delete(key);
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
      return;
    }
    await SecureStore.deleteItemAsync(key);
  } catch {
    memoryFallback.delete(key);
  }
}

export const Storage = {
  async getAccessToken(): Promise<string | null> {
    return getSecureItem(STORAGE_KEYS.ACCESS_TOKEN);
  },

  async setAccessToken(token: string): Promise<void> {
    await setSecureItem(STORAGE_KEYS.ACCESS_TOKEN, token);
  },

  async getRefreshToken(): Promise<string | null> {
    return getSecureItem(STORAGE_KEYS.REFRESH_TOKEN);
  },

  async setRefreshToken(token: string): Promise<void> {
    await setSecureItem(STORAGE_KEYS.REFRESH_TOKEN, token);
  },

  async getActiveBranchId(): Promise<string | null> {
    return getSecureItem(STORAGE_KEYS.ACTIVE_BRANCH_ID);
  },

  async setActiveBranchId(branchId: string): Promise<void> {
    await setSecureItem(STORAGE_KEYS.ACTIVE_BRANCH_ID, branchId);
  },

  async getApiUrl(): Promise<string | null> {
    return getSecureItem(STORAGE_KEYS.API_BASE_URL);
  },

  async setApiUrl(url: string): Promise<void> {
    await setSecureItem(STORAGE_KEYS.API_BASE_URL, url);
  },

  async clearAuth(): Promise<void> {
    await Promise.all([
      deleteSecureItem(STORAGE_KEYS.ACCESS_TOKEN),
      deleteSecureItem(STORAGE_KEYS.REFRESH_TOKEN),
      deleteSecureItem(STORAGE_KEYS.ACTIVE_BRANCH_ID),
    ]);
  },
};
