import { DomainError } from '../logic.js';

/**
 * Перевіряє req.body (або req.query) за zod-схемою. Успіх — у req.body потрапляють уже
 * очищені дані; помилка — 400 VALIDATION з повідомленням для кожного поля.
 */
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (result.success) {
      req[source] = result.data;
      return next();
    }
    const fields = {};
    for (const issue of result.error.issues) {
      fields[issue.path.join('.') || 'body'] ??= issue.message;
    }
    next(new DomainError(400, 'VALIDATION', 'Check the highlighted fields', fields));
  };
}
