// Каталог: сервери, автопарк, перевірка SHA-256 файлів авто, таблиця лідерів.
import { Router } from 'express';
import { DomainError, buildLeaderboard } from '../logic.js';
import { validate } from '../middleware/validate.js';
import { leaderboardQuerySchema, verifySchema } from '../schemas.js';

export function catalogRoutes({ store, serverView, findCar }) {
  const router = Router();

  router.get('/servers', (_req, res) => res.json(store.servers.map((s) => serverView(s.id))));

  router.get('/servers/:id', (req, res) => {
    const server = serverView(req.params.id);
    if (!server)
      throw new DomainError(404, 'SERVER_NOT_FOUND', `Server node "${req.params.id}" not found`);
    res.json(server);
  });

  router.get('/cars', (_req, res) => res.json(store.cars));

  router.post('/cars/:id/verify', validate(verifySchema), (req, res) => {
    const car = findCar(req.params.id);
    if (!car) throw new DomainError(404, 'CAR_NOT_FOUND', 'Car not found');
    const matched = req.body.checksum === car.sha256;
    store.log(matched ? 'CHECKSUM' : 'WARN', `SHA-256 ${matched ? 'Pass' : 'MISMATCH'}: ${car.id}`);
    store.save();
    res.json({
      carId: car.id,
      matched,
      hash: car.sha256,
      status: matched ? 'CHECKSUM_PASS' : 'CHECKSUM_MISMATCH',
    });
  });

  router.get('/leaderboard/:serverId', validate(leaderboardQuerySchema, 'query'), (req, res) => {
    if (!store.servers.some((s) => s.id === req.params.serverId))
      throw new DomainError(
        404,
        'SERVER_NOT_FOUND',
        `Server node "${req.params.serverId}" not found`
      );
    const laps = store.data.laps.filter((l) => l.serverId === req.params.serverId);
    res.json(buildLeaderboard(laps, store.data.users).slice(0, req.query.limit));
  });

  return router;
}
