import { useCallback, useEffect } from 'react';
import { http, normalizeError, refreshSession, setAccessToken } from '../services/apiClient';
import { useAppStore } from '../store/useAppStore';

/**
 * useAuthBootstrap — викликається один раз у <App />:
 *  - відновлює сесію пілота за refresh-cookie (POST /auth/refresh);
 *  - слухає подію завершення сесії від axios-interceptor'а і виконує вихід.
 */
export function useAuthBootstrap() {
  const authStatus = useAppStore((s) => s.authStatus);
  const login = useAppStore((s) => s.login);
  const logout = useAppStore((s) => s.logout);

  useEffect(() => {
    if (authStatus !== 'checking') return;
    refreshSession()
      .then((data) => login(data.user))
      .catch(() => logout());
  }, [authStatus, login, logout]);

  useEffect(() => {
    window.addEventListener('mkv:unauthorized', logout);
    return () => window.removeEventListener('mkv:unauthorized', logout);
  }, [logout]);
}

/**
 * useAuth — авторизація пілота: вхід (email/callsign), Steam OpenID, реєстрація, вихід.
 * Стан користувача зберігається в глобальному Zustand-store, access token — у пам'яті
 * apiClient, refresh token — у httpOnly cookie, яку ставить сервер.
 */
export function useAuth() {
  const { user, isAuthenticated, authStatus, login, logout, openAuthModal, updateUser } =
    useAppStore();

  const authenticate = useCallback(
    async (path, body) => {
      try {
        const res = await http.post(path, body);
        setAccessToken(res.data.accessToken);
        login(res.data.user);
        return res.data.user;
      } catch (e) {
        throw normalizeError(e);
      }
    },
    [login]
  );

  const signIn = useCallback(
    (loginOrEmail, password) => authenticate('/auth/login', { login: loginOrEmail, password }),
    [authenticate]
  );
  const signInWithSteam = useCallback(
    (steamId) => authenticate('/auth/steam', { steamId }),
    [authenticate]
  );
  const register = useCallback((form) => authenticate('/auth/register', form), [authenticate]);

  // Сервер відкликає refresh token і видаляє cookie; локально виходимо в будь-якому разі
  const signOut = useCallback(async () => {
    try {
      await http.post('/auth/logout');
    } catch {
      /* мережа недоступна — все одно завершуємо сесію в інтерфейсі */
    }
    setAccessToken(null);
    logout();
  }, [logout]);

  /** Повертає true, якщо пілот авторизований; інакше відкриває вікно входу. */
  const requireAuth = useCallback(() => {
    if (isAuthenticated) return true;
    openAuthModal();
    return false;
  }, [isAuthenticated, openAuthModal]);

  return {
    user,
    isAuthenticated,
    status: authStatus,
    signIn,
    signInWithSteam,
    register,
    signOut,
    requireAuth,
    updateUser,
  };
}
