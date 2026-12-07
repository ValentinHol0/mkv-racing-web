// Дії пілота: вибір авто, підключення до сервера, сесії, зарахування кіл, статистика.
// Усі маршрути вимагають авторизації (access token).
import crypto from 'node:crypto';
import { Router } from 'express';
import {
  DomainError,
  checkJoin,
  isLapValid,
  licenseFor,
  ratingDelta,
  validateLap,
} from '../logic.js';
import { validate } from '../middleware/validate.js';
import { joinSchema, lapSchema, selectCarSchema } from '../schemas.js';
import { publicUser } from '../views.js';

const now = () => new Date().toISOString();

export function racingRoutes({ store, auth, serverView, findCar }) {
  const router = Router();
  const { data } = store;

  router.post('/garage/select', auth, validate(selectCarSchema), (req, res) => {
    const car = findCar(req.body.carId);
    if (!car) throw new DomainError(404, 'CAR_NOT_FOUND', 'Car not found');
    const license = licenseFor(req.user.rating);
    if (!license.classes.includes(car.carClass))
      throw new DomainError(
        403,
        'LICENSE_TOO_LOW',
        `${license.title} license does not unlock class ${car.carClass}`
      );
    req.user.selectedCarId = car.id;
    store.save();
    res.json(publicUser(req.user));
  });

  router.post('/servers/:id/join', auth, validate(joinSchema), (req, res) => {
    const car = findCar(req.body.carId ?? req.user.selectedCarId);
    try {
      const result = checkJoin({
        server: serverView(req.params.id),
        car,
        user: req.user,
        clientChecksum: req.body.checksum,
      });
      // Пілот може бути лише в одній активній сесії
      data.sessions.forEach((s) => {
        if (s.userId === req.user.id) s.active = false;
      });
      data.sessions.push({
        id: crypto.randomUUID(),
        userId: req.user.id,
        serverId: req.params.id,
        carId: car.id,
        active: true,
        startedAt: now(),
      });
      store.log('CHECKSUM', `Client [${req.user.callsign}] SHA-256 Checksum Pass: ${car.id}`);
      store.log('INFO', `${req.user.callsign} joined ${req.params.id} in ${car.name}`);
      store.save();
      res.status(201).json({ ...result, server: serverView(req.params.id) });
    } catch (e) {
      store.log('WARN', `Join rejected for ${req.user.callsign} on ${req.params.id}: ${e.code}`);
      store.save();
      throw e;
    }
  });

  router.get('/sessions/current', auth, (req, res) => {
    res.json(data.sessions.find((s) => s.userId === req.user.id && s.active) ?? null);
  });

  router.post('/sessions/leave', auth, (req, res) => {
    data.sessions.forEach((s) => {
      if (s.userId === req.user.id) s.active = false;
    });
    store.log('INFO', `${req.user.callsign} left the server`);
    store.save();
    res.json({ ok: true });
  });

  router.post('/laps', auth, validate(lapSchema), (req, res) => {
    const { serverId, carId, timeMs, incidents } = req.body;
    validateLap({
      server: store.servers.find((s) => s.id === serverId),
      car: findCar(carId),
      timeMs,
      incidents,
    });
    const valid = isLapValid(incidents);
    const serverLaps = data.laps.filter((l) => l.serverId === serverId && l.valid);
    const isPersonalBest =
      valid && serverLaps.filter((l) => l.userId === req.user.id).every((l) => timeMs < l.timeMs);
    const isServerRecord = valid && serverLaps.every((l) => timeMs < l.timeMs);
    const delta = ratingDelta({ valid, isPersonalBest, isServerRecord });
    const lap = {
      id: crypto.randomUUID(),
      userId: req.user.id,
      serverId,
      carId,
      timeMs,
      incidents,
      valid,
      createdAt: now(),
    };
    data.laps.push(lap);
    req.user.rating = Math.max(0, req.user.rating + delta);
    req.user.incidents += incidents;
    store.log(
      valid ? 'INFO' : 'WARN',
      `${req.user.callsign} lap ${timeMs} ms on ${serverId} (${valid ? 'valid' : 'INVALID'}, ${delta >= 0 ? '+' : ''}${delta} RP)`
    );
    store.save();
    res.status(201).json({
      lap,
      valid,
      isPersonalBest,
      isServerRecord,
      ratingDelta: delta,
      user: publicUser(req.user),
    });
  });

  router.get('/me/stats', auth, (req, res) => {
    const laps = data.laps.filter((l) => l.userId === req.user.id);
    const valid = laps.filter((l) => l.valid);
    const best = (list) =>
      list.length ? list.reduce((a, b) => (b.timeMs < a.timeMs ? b : a)) : null;
    res.json({
      totalLaps: laps.length,
      validLaps: valid.length,
      bestLap: best(valid.filter((l) => l.serverId === 'srp-tokyo-01')),
      byCar: store.cars
        .map((c) => {
          const mine = valid.filter((l) => l.carId === c.id);
          return {
            carId: c.id,
            car: c.name,
            topSpeed: c.topSpeed,
            laps: mine.length,
            bestMs: best(mine)?.timeMs ?? null,
          };
        })
        .filter((r) => r.laps > 0),
      recent: laps.slice(-5).reverse(),
    });
  });

  return router;
}
