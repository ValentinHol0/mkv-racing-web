// Паролі зберігаються лише як scrypt-хеш з випадковою сіллю: "сіль:хеш".
import crypto from 'node:crypto';

const KEY_LENGTH = 32;

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return `${salt}:${crypto.scryptSync(password, salt, KEY_LENGTH).toString('hex')}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = crypto.scryptSync(password, salt, KEY_LENGTH);
  // timingSafeEqual: час порівняння не залежить від того, скільки байтів збіглося
  return expected.length === actual.length && crypto.timingSafeEqual(actual, expected);
}
