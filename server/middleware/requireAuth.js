import { DomainError } from '../logic.js';

/** Пропускає далі лише запити з дійсним access token; кладе пілота в req.user. */
export function requireAuth({ store, tokens }) {
  return (req, _res, next) => {
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token)
      return next(new DomainError(401, 'UNAUTHORIZED', 'Pilot authentication required'));
    try {
      const payload = tokens.verifyAccessToken(token);
      const user = store.data.users.find((u) => u.id === payload.sub);
      if (!user) throw new DomainError(401, 'UNAUTHORIZED', 'Pilot authentication required');
      req.user = user;
      next();
    } catch (e) {
      next(e);
    }
  };
}
