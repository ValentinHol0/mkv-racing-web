// Конфігурація MKV Racing API. Значення беруться зі змінних оточення або файлу .env
// (див. .env.example); значення за замовчуванням підходять для локальної розробки.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));

try {
  process.loadEnvFile(path.join(dir, '..', '.env'));
} catch {
  // .env необов'язковий
}

const env = process.env;
const isProd = env.NODE_ENV === 'production';

if (isProd && !env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set when NODE_ENV=production');
}

export const config = {
  port: Number(env.API_PORT || 4000),
  isProd,
  // Звідки дозволені запити з cookie (CORS). У dev Vite проксує /api, тож запити same-origin.
  clientOrigin: env.CLIENT_ORIGIN || 'http://localhost:5173',
  jwtSecret: env.JWT_SECRET || 'mkv-racing-dev-access-secret',
  accessTokenTtl: env.ACCESS_TOKEN_TTL || '15m',
  refreshTokenDays: Number(env.REFRESH_TOKEN_DAYS || 7),
  dbFile: env.DB_FILE || path.join(dir, 'db.json'),
  // Штучна затримка відповіді, щоб у UI було видно стани завантаження
  delayMs: Number(env.API_DELAY_MS ?? 200),
  // Скільки спроб входу/реєстрації дозволено з однієї IP-адреси за 15 хвилин
  authRateLimit: Number(env.AUTH_RATE_LIMIT || 20),
  logRequests: env.NODE_ENV !== 'test',
};
