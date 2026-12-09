import { ERROR_CODE, isApiError, type ApiSuccess, type AuthResponse } from '@app/shared';
import axios, { type AxiosError, type AxiosRequestConfig } from 'axios';
import { toApiClientError } from './apiError';
import { authSession } from './authSession';
import { env } from './env';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Set on the refresh call itself so a failing refresh never triggers another refresh. */
    skipAuthRefresh?: boolean;
    /** Set once a request has been replayed after a refresh, so it is replayed at most once. */
    authRetried?: boolean;
  }
}

const REFRESH_PATH = '/auth/refresh';

export const apiClient = axios.create({
  baseURL: env.apiUrl,
  // Sends the httpOnly refresh cookie; the Vite proxy keeps it same-origin in development.
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use((config) => {
  const token = authSession.getAccessToken();
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

let refreshInFlight: Promise<boolean> | null = null;

/**
 * Exchanges the refresh cookie for a new access token. Every caller (app start, and any number
 * of requests that hit TOKEN_EXPIRED at once) shares one in-flight call: the server rotates the
 * refresh token, so a second parallel refresh would present a revoked token and look like theft.
 */
export function refreshSession(): Promise<boolean> {
  refreshInFlight ??= apiClient
    .post<ApiSuccess<AuthResponse>>(REFRESH_PATH, undefined, { skipAuthRefresh: true })
    .then((response) => {
      authSession.start(response.data.data, 'refresh');
      return true;
    })
    .catch(() => {
      if (authSession.getAccessToken()) authSession.end('expired');
      return false;
    })
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

function isTokenExpired(error: AxiosError): boolean {
  const body: unknown = error.response?.data;
  return (
    error.response?.status === 401 &&
    isApiError(body) &&
    body.error.code === ERROR_CODE.TOKEN_EXPIRED
  );
}

apiClient.interceptors.response.use(undefined, async (error: unknown) => {
  if (axios.isAxiosError(error) && error.config && isTokenExpired(error)) {
    const config: AxiosRequestConfig = error.config;
    if (!config.skipAuthRefresh && !config.authRetried) {
      config.authRetried = true;
      if (await refreshSession()) return apiClient.request(config);
    }
  }
  throw toApiClientError(error);
});

/* Typed helpers: request functions in each feature's api.ts return the unwrapped `data`. */

export async function getData<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.get<ApiSuccess<T>>(url, config);
  return response.data.data;
}

export async function postData<T>(url: string, body?: unknown): Promise<T> {
  const response = await apiClient.post<ApiSuccess<T>>(url, body);
  return response.data.data;
}

export async function patchData<T>(url: string, body: unknown): Promise<T> {
  const response = await apiClient.patch<ApiSuccess<T>>(url, body);
  return response.data.data;
}

export async function deleteData<T>(url: string): Promise<T> {
  const response = await apiClient.delete<ApiSuccess<T>>(url);
  return response.data.data;
}

/** Drops empty values so query strings stay clean (`?search=` is never sent). */
export function toQueryParams(query: object): Record<string, string | number | boolean> {
  const params: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === 'string' && value.trim() !== '') params[key] = value;
    if (typeof value === 'number' || typeof value === 'boolean') params[key] = value;
  }
  return params;
}
