/**
 * MKV Racing REST API Client (axios) & Protocol Dispatcher
 */
import axios from 'axios';

// У dev-режимі Vite проксує /api на Express-сервер (див. vite.config.js)
const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10_000,
  withCredentials: true, // httpOnly cookie з refresh token надсилається браузером автоматично
});

// Access token (JWT, 15 хв) тримаємо лише в пам'яті — не в localStorage, щоб XSS-скрипт
// не міг його прочитати. Після перезавантаження сторінки його відновлює /auth/refresh.
let accessToken = null;
export const setAccessToken = (token) => {
  accessToken = token;
};

// Request interceptor: кожен запит автоматично отримує Bearer-токен пілота
http.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// Одночасні запити з простроченим токеном чекають на один спільний /auth/refresh
let refreshing = null;
export function refreshSession() {
  refreshing ??= http
    .post('/auth/refresh')
    .then((res) => {
      setAccessToken(res.data.accessToken);
      return res.data;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

const NO_RETRY = /^\/auth\/(login|register|steam|refresh|logout)/;

// Response interceptor: 401 → пробуємо тихо оновити сесію і повторити запит один раз;
// якщо оновити не вдалося — повідомляємо застосунок про завершення сесії.
http.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      original &&
      !original._retried &&
      accessToken &&
      !NO_RETRY.test(original.url)
    ) {
      original._retried = true;
      try {
        await refreshSession();
        return http(original);
      } catch {
        setAccessToken(null);
        window.dispatchEvent(new Event('mkv:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

/** Приводить будь-яку помилку axios до вигляду { status, code, message, fields }. */
export function normalizeError(error) {
  if (axios.isCancel(error)) return null;
  const data = error.response?.data;
  return {
    status: error.response?.status ?? 0,
    code: data?.code ?? (error.response ? 'HTTP_ERROR' : 'NETWORK'),
    message:
      data?.message ??
      (error.response
        ? `HTTP error ${error.response.status}`
        : 'MKV API is unreachable. Start it with `npm run server`.'),
    fields: data?.fields ?? {},
  };
}

export const apiClient = {
  /**
   * Triggers the custom browser protocol acmanager:// to launch Content Manager.
   */
  launchAcManager(joinUrl) {
    if (typeof window !== 'undefined') {
      window.location.href = joinUrl;
      return true;
    }
    return false;
  },
};
