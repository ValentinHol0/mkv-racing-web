// Токени авторизації.
//  - access token: JWT (HS256), живе 15 хв, клієнт тримає його лише в пам'яті й надсилає
//    в заголовку Authorization: Bearer <token>;
//  - refresh token: випадковий рядок у httpOnly cookie (JavaScript сторінки його не бачить),
//    живе 7 днів; у базі зберігається тільки його SHA-256. При кожному оновленні токен
//    замінюється новим (rotation), а повторне використання старого вважається крадіжкою
//    і завершує всі сесії пілота.
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { DomainError } from '../logic.js';

export const REFRESH_COOKIE = 'mkv_refresh';
const ISSUER = 'mkv-racing-api';
const DAY_MS = 24 * 60 * 60 * 1000;

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

export function createTokenService({ store, config }) {
  const records = () => store.data.refreshTokens;

  function signAccessToken(user) {
    return jwt.sign({ sub: user.id, callsign: user.callsign }, config.jwtSecret, {
      expiresIn: config.accessTokenTtl,
      issuer: ISSUER,
    });
  }

  function verifyAccessToken(token) {
    try {
      return jwt.verify(token, config.jwtSecret, { issuer: ISSUER, algorithms: ['HS256'] });
    } catch (e) {
      if (e.name === 'TokenExpiredError')
        throw new DomainError(401, 'TOKEN_EXPIRED', 'Access token expired');
      throw new DomainError(401, 'UNAUTHORIZED', 'Pilot authentication required');
    }
  }

  function issueRefreshToken(userId) {
    const token = crypto.randomBytes(48).toString('base64url');
    const now = Date.now();
    // Прострочені записи більше не потрібні навіть для виявлення повторного використання
    store.data.refreshTokens = records().filter((r) => r.expiresAt > now);
    records().push({
      id: crypto.randomUUID(),
      userId,
      tokenHash: sha256(token),
      createdAt: new Date(now).toISOString(),
      expiresAt: now + config.refreshTokenDays * DAY_MS,
      revokedAt: null,
    });
    return token;
  }

  function revokeAll(userId) {
    const now = new Date().toISOString();
    records().forEach((r) => {
      if (r.userId === userId && !r.revokedAt) r.revokedAt = now;
    });
  }

  /** Перевіряє refresh token і видає новий замість нього. Повертає { userId, token }. */
  function rotateRefreshToken(token) {
    const record = token && records().find((r) => r.tokenHash === sha256(token));
    if (!record || record.expiresAt <= Date.now())
      throw new DomainError(401, 'REFRESH_INVALID', 'Session expired, please sign in again');
    if (record.revokedAt) {
      revokeAll(record.userId);
      throw new DomainError(401, 'REFRESH_REUSED', 'Session was revoked, please sign in again');
    }
    record.revokedAt = new Date().toISOString();
    return { userId: record.userId, token: issueRefreshToken(record.userId) };
  }

  function revokeRefreshToken(token) {
    const record = token && records().find((r) => r.tokenHash === sha256(token));
    if (record && !record.revokedAt) record.revokedAt = new Date().toISOString();
  }

  const cookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: config.isProd,
    path: '/api/v1/auth',
    maxAge: config.refreshTokenDays * DAY_MS,
  };

  return {
    signAccessToken,
    verifyAccessToken,
    issueRefreshToken,
    rotateRefreshToken,
    revokeRefreshToken,
    revokeAll,
    cookieOptions,
  };
}
