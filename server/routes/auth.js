// Авторизація: реєстрація, вхід (email/позивний або Steam), оновлення сесії, вихід, профіль.
import crypto from 'node:crypto';
import { Router } from 'express';
import { DomainError, validateRegistration } from '../logic.js';
import { hashPassword, verifyPassword } from '../auth/passwords.js';
import { REFRESH_COOKIE } from '../auth/tokens.js';
import { authLimiter } from '../middleware/errors.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, steamSchema } from '../schemas.js';
import { publicUser } from '../views.js';

export function authRoutes({ store, config, tokens, auth, findUserByLogin }) {
  const router = Router();
  const limiter = authLimiter(config.authRateLimit);

  /** Відповідь на успішний вхід: access token у тілі, refresh token — у httpOnly cookie. */
  function startSession(res, user, status = 200) {
    res.cookie(REFRESH_COOKIE, tokens.issueRefreshToken(user.id), tokens.cookieOptions);
    store.save();
    res.status(status).json({ accessToken: tokens.signAccessToken(user), user: publicUser(user) });
  }

  router.post('/register', limiter, (req, res) => {
    const { email, callsign, password, steamId, name } = req.body ?? {};
    const errors = validateRegistration({ email, callsign, password, steamId });
    if (findUserByLogin(email)) errors.email = 'This email is already registered';
    if (findUserByLogin(callsign)) errors.callsign = 'This callsign is already taken';
    if (steamId && store.data.users.some((u) => u.steamId === steamId))
      errors.steamId = 'This Steam account is already linked';
    if (Object.keys(errors).length)
      throw new DomainError(400, 'VALIDATION', 'Check the highlighted fields', errors);

    const user = {
      id: crypto.randomUUID(),
      name: String(name || callsign).slice(0, 40),
      callsign,
      email,
      steamId: steamId || null,
      passwordHash: hashPassword(password),
      rating: 0,
      incidents: 0,
      selectedCarId: 'bmw-m5cs',
      createdAt: new Date().toISOString(),
    };
    store.data.users.push(user);
    store.log('INFO', `New pilot registered: ${callsign} (Rookie license)`);
    startSession(res, user, 201);
  });

  router.post('/login', limiter, validate(loginSchema), (req, res) => {
    const user = findUserByLogin(req.body.login);
    if (!user || !verifyPassword(req.body.password, user.passwordHash))
      throw new DomainError(401, 'BAD_CREDENTIALS', 'Invalid email/callsign or security token');
    startSession(res, user);
  });

  // Steam OpenID 2.0 у навчальному середовищі імітується: вхід за прив'язаним SteamID64.
  router.post('/steam', limiter, validate(steamSchema), (req, res) => {
    const steamId = req.body.steamId ?? '76561198000000001';
    const user = store.data.users.find((u) => u.steamId === steamId);
    if (!user)
      throw new DomainError(404, 'STEAM_NOT_LINKED', 'No pilot account is linked to this Steam ID');
    startSession(res, user);
  });

  // Тихе оновлення: за refresh-cookie видаємо новий access token (і новий refresh token).
  router.post('/refresh', (req, res) => {
    try {
      const { userId, token } = tokens.rotateRefreshToken(req.cookies[REFRESH_COOKIE]);
      const user = store.data.users.find((u) => u.id === userId);
      if (!user) throw new DomainError(401, 'REFRESH_INVALID', 'Session expired');
      res.cookie(REFRESH_COOKIE, token, tokens.cookieOptions);
      store.save();
      res.json({ accessToken: tokens.signAccessToken(user), user: publicUser(user) });
    } catch (e) {
      store.save(); // відкликання сесій при повторному використанні токена має зберегтися
      res.clearCookie(REFRESH_COOKIE, { path: tokens.cookieOptions.path });
      throw e;
    }
  });

  router.post('/logout', (req, res) => {
    tokens.revokeRefreshToken(req.cookies[REFRESH_COOKIE]);
    store.save();
    res.clearCookie(REFRESH_COOKIE, { path: tokens.cookieOptions.path });
    res.status(204).end();
  });

  router.get('/me', auth, (req, res) => res.json(publicUser(req.user)));

  return router;
}
