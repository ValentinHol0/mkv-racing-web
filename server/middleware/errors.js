import rateLimit from 'express-rate-limit';
import { DomainError } from '../logic.js';

/** Невідомий маршрут API → 404 у тому ж форматі, що й інші помилки. */
export function notFound(req, _res, next) {
  next(new DomainError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));
}

/** Єдиний формат помилки для клієнта: { code, message, fields }. */
export function errorHandler(err, _req, res, _next) {
  if (err.type === 'entity.parse.failed') {
    err = new DomainError(400, 'BAD_JSON', 'Request body is not valid JSON');
  } else if (err.type === 'entity.too.large') {
    err = new DomainError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  }
  const status = err instanceof DomainError ? err.status : 500;
  if (status === 500) console.error(err);
  res.status(status).json({
    code: status === 500 ? 'INTERNAL' : err.code,
    // Деталі внутрішніх помилок клієнту не віддаємо
    message: status === 500 ? 'Internal server error' : err.message,
    fields: err.fields,
  });
}

/** Обмеження кількості спроб входу/реєстрації (захист від підбору пароля). */
export function authLimiter(limit) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new DomainError(429, 'TOO_MANY_REQUESTS', 'Too many attempts, try again in 15 minutes')),
  });
}

/** Логування запитів у консоль: метод, адреса, статус, час виконання. */
export function requestLogger(req, res, next) {
  const started = performance.now();
  res.on('finish', () => {
    const ms = (performance.now() - started).toFixed(0);
    console.info(`${req.method} ${req.originalUrl} → ${res.statusCode} (${ms} ms)`);
  });
  next();
}
