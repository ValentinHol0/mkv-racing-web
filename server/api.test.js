// Інтеграційні тести REST API: справжні HTTP-запити до Express-застосунку (supertest),
// сховище — у пам'яті, тому db.json не змінюється.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from './app.js';
import { createStore } from './store.js';
import { config as baseConfig } from './config.js';

const config = { ...baseConfig, delayMs: 0, logRequests: false, authRateLimit: 100 };
const PILOT = { login: 'pilot@mkvracing.com', password: 'TelemetryToken2026!' };
const API = '/api/v1';

function setup(overrides = {}) {
  const store = createStore(null);
  const app = createApp({ store, config: { ...config, ...overrides } });
  return { store, app, agent: request.agent(app) };
}

async function signIn(agent, credentials = PILOT) {
  const res = await agent.post(`${API}/auth/login`).send(credentials).expect(200);
  return res.body.accessToken;
}

const refreshCookie = (res) =>
  (res.headers['set-cookie'] ?? []).find((c) => c.startsWith('mkv_refresh='));

describe('System', () => {
  test('health, OpenAPI та Swagger UI доступні', async () => {
    const { app } = setup();
    const health = await request(app).get(`${API}/health`).expect(200);
    assert.equal(health.body.status, 'ok');
    const spec = await request(app).get(`${API}/openapi.json`).expect(200);
    assert.ok(spec.body.paths['/auth/login']);
    await request(app).get('/api/docs/').expect(200);
  });

  test('невідомий маршрут → 404, зламаний JSON → 400, заголовки безпеки helmet', async () => {
    const { app } = setup();
    const missing = await request(app).get(`${API}/nope`).expect(404);
    assert.equal(missing.body.code, 'NOT_FOUND');
    const bad = await request(app)
      .post(`${API}/auth/login`)
      .set('Content-Type', 'application/json')
      .send('{bad json')
      .expect(400);
    assert.equal(bad.body.code, 'BAD_JSON');
    assert.equal(missing.headers['x-content-type-options'], 'nosniff');
    assert.equal(missing.headers['x-powered-by'], undefined);
  });
});

describe('Auth', () => {
  test('вхід: JWT у тілі, refresh token у httpOnly cookie, без хешу пароля', async () => {
    const { agent } = setup();
    const res = await agent.post(`${API}/auth/login`).send(PILOT).expect(200);
    const payload = jwt.verify(res.body.accessToken, config.jwtSecret);
    assert.equal(payload.sub, res.body.user.id);
    assert.equal(res.body.user.callsign, 'ApexPredator_UA');
    assert.equal(res.body.user.passwordHash, undefined);
    const cookie = refreshCookie(res);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
    assert.match(cookie, /Path=\/api\/v1\/auth/);
  });

  test('вхід за позивним; невірний пароль → 401; порожні поля → 400 по полях', async () => {
    const { agent } = setup();
    await signIn(agent, { login: 'apexpredator_ua', password: PILOT.password });
    const wrong = await agent
      .post(`${API}/auth/login`)
      .send({ ...PILOT, password: 'nope' })
      .expect(401);
    assert.equal(wrong.body.code, 'BAD_CREDENTIALS');
    const empty = await agent.post(`${API}/auth/login`).send({}).expect(400);
    assert.equal(empty.body.code, 'VALIDATION');
    assert.ok(empty.body.fields.login && empty.body.fields.password);
  });

  test('реєстрація: ліцензія ROOKIE, дублікати й невалідні поля відхиляються', async () => {
    const { agent } = setup();
    const form = {
      email: 'rookie@mkvracing.com',
      callsign: 'Night_Rookie',
      password: 'Rookie2026',
    };
    const res = await agent.post(`${API}/auth/register`).send(form).expect(201);
    assert.equal(res.body.user.license, 'ROOKIE');
    assert.ok(refreshCookie(res));
    const dup = await agent.post(`${API}/auth/register`).send(form).expect(400);
    assert.ok(dup.body.fields.email && dup.body.fields.callsign);
    const bad = await agent
      .post(`${API}/auth/register`)
      .send({ email: 'x', callsign: 'a', password: '123' })
      .expect(400);
    assert.deepEqual(Object.keys(bad.body.fields).sort(), ['callsign', 'email', 'password']);
  });

  test('/auth/me: без токена, з підробленим і з простроченим токеном → 401', async () => {
    const { app, agent, store } = setup();
    const token = await signIn(agent);
    const me = await request(app).get(`${API}/auth/me`).set('Authorization', `Bearer ${token}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.license, 'PRO');

    const none = await request(app).get(`${API}/auth/me`).expect(401);
    assert.equal(none.body.code, 'UNAUTHORIZED');
    const forged = jwt.sign({ sub: store.data.users[0].id }, 'another-secret', {
      issuer: 'mkv-racing-api',
    });
    await request(app).get(`${API}/auth/me`).set('Authorization', `Bearer ${forged}`).expect(401);
    const expired = jwt.sign(
      { sub: store.data.users[0].id, exp: Math.floor(Date.now() / 1000) - 60 },
      config.jwtSecret,
      { issuer: 'mkv-racing-api' }
    );
    const res = await request(app)
      .get(`${API}/auth/me`)
      .set('Authorization', `Bearer ${expired}`)
      .expect(401);
    assert.equal(res.body.code, 'TOKEN_EXPIRED');
  });

  test('refresh: видає новий access token і замінює refresh token (rotation)', async () => {
    const { agent } = setup();
    const login = await agent.post(`${API}/auth/login`).send(PILOT);
    const res = await agent.post(`${API}/auth/refresh`).expect(200);
    assert.ok(res.body.accessToken);
    assert.equal(res.body.user.callsign, 'ApexPredator_UA');
    assert.notEqual(refreshCookie(res), refreshCookie(login));
  });

  test('повторне використання старого refresh token завершує всі сесії пілота', async () => {
    const { app, agent } = setup();
    const login = await agent.post(`${API}/auth/login`).send(PILOT);
    const stolen = refreshCookie(login).split(';')[0];
    await agent.post(`${API}/auth/refresh`).expect(200); // легітимний клієнт оновився
    const reuse = await request(app).post(`${API}/auth/refresh`).set('Cookie', stolen).expect(401);
    assert.equal(reuse.body.code, 'REFRESH_REUSED');
    // Свіжий токен легітимного клієнта теж відкликано
    await agent.post(`${API}/auth/refresh`).expect(401);
  });

  test('без cookie refresh неможливий; logout відкликає сесію', async () => {
    const { app, agent } = setup();
    const none = await request(app).post(`${API}/auth/refresh`).expect(401);
    assert.equal(none.body.code, 'REFRESH_INVALID');
    await signIn(agent);
    await agent.post(`${API}/auth/logout`).expect(204);
    await agent.post(`${API}/auth/refresh`).expect(401);
  });

  test("Steam: вхід за SteamID64, неприв'язаний → 404, невірний формат → 400", async () => {
    const { agent } = setup();
    await agent.post(`${API}/auth/steam`).send({}).expect(200);
    const unknown = await agent
      .post(`${API}/auth/steam`)
      .send({ steamId: '76561198000000999' })
      .expect(404);
    assert.equal(unknown.body.code, 'STEAM_NOT_LINKED');
    await agent.post(`${API}/auth/steam`).send({ steamId: '123' }).expect(400);
  });

  test('обмеження спроб входу: після ліміту → 429', async () => {
    const { app } = setup({ authRateLimit: 3 });
    for (let i = 0; i < 3; i++) {
      await request(app)
        .post(`${API}/auth/login`)
        .send({ ...PILOT, password: 'x' })
        .expect(401);
    }
    const blocked = await request(app).post(`${API}/auth/login`).send(PILOT).expect(429);
    assert.equal(blocked.body.code, 'TOO_MANY_REQUESTS');
  });
});

describe('Racing', () => {
  test('сервери: список з live-станом, невідомий сервер → 404', async () => {
    const { app } = setup();
    const list = await request(app).get(`${API}/servers`).expect(200);
    assert.equal(list.body.length, 2);
    assert.ok('freeSlots' in list.body[0] && 'ping' in list.body[0]);
    const missing = await request(app).get(`${API}/servers/unknown`).expect(404);
    assert.equal(missing.body.code, 'SERVER_NOT_FOUND');
  });

  test('допуск на сервер: гість, клас авто, SHA-256 і успішне підключення', async () => {
    const { app, agent, store } = setup();
    const supra = store.cars.find((c) => c.id === 'supra-mkv');
    await request(app).post(`${API}/servers/srp-tokyo-01/join`).send({}).expect(401);

    const token = await signIn(agent);
    const join = (serverId, body) =>
      request(app)
        .post(`${API}/servers/${serverId}/join`)
        .set('Authorization', `Bearer ${token}`)
        .send(body);

    const georgia = await join('georgia-tbilisi-02', {
      carId: 'supra-mkv',
      checksum: supra.sha256,
    });
    assert.equal(georgia.status, 422);
    assert.equal(georgia.body.code, 'CLASS_NOT_ALLOWED');

    const mismatch = await join('srp-tokyo-01', { carId: 'supra-mkv', checksum: 'outdated' });
    assert.equal(mismatch.body.code, 'CHECKSUM_MISMATCH');

    const ok = await join('srp-tokyo-01', { carId: 'supra-mkv', checksum: supra.sha256 });
    assert.equal(ok.status, 201);
    assert.match(ok.body.joinUrl, /^acmanager:\/\//);

    const auth = { Authorization: `Bearer ${token}` };
    const current = await request(app).get(`${API}/sessions/current`).set(auth).expect(200);
    assert.equal(current.body.serverId, 'srp-tokyo-01');
    await request(app).post(`${API}/sessions/leave`).set(auth).expect(200);
    const after = await request(app).get(`${API}/sessions/current`).set(auth).expect(200);
    assert.equal(after.body, null);
  });

  test('гараж: ліцензія ROOKIE не відкриває клас S', async () => {
    const { agent } = setup();
    const reg = await agent
      .post(`${API}/auth/register`)
      .send({ email: 'new@mkvracing.com', callsign: 'NewPilot', password: 'Pilot2026' });
    const auth = { Authorization: `Bearer ${reg.body.accessToken}` };
    const denied = await agent
      .post(`${API}/garage/select`)
      .set(auth)
      .send({ carId: 'supra-mkv' })
      .expect(403);
    assert.equal(denied.body.code, 'LICENSE_TOO_LOW');
    const ok = await agent.post(`${API}/garage/select`).set(auth).send({ carId: 'bmw-m5cs' });
    assert.equal(ok.body.selectedCarId, 'bmw-m5cs');
  });

  test('кола: типи даних, anti-cheat, рекорд сервера +85 RP, лідерборд і статистика', async () => {
    const { app, agent } = setup();
    const auth = { Authorization: `Bearer ${await signIn(agent)}` };
    const lap = (body) => request(app).post(`${API}/laps`).set(auth).send(body);

    const badType = await lap({ serverId: 'srp-tokyo-01', carId: 'supra-mkv', timeMs: '3:47' });
    assert.equal(badType.status, 400);
    assert.ok(badType.body.fields.timeMs);

    const tooFast = await lap({ serverId: 'srp-tokyo-01', carId: 'supra-mkv', timeMs: 65_000 });
    assert.equal(tooFast.body.code, 'LAP_TOO_FAST');

    const record = await lap({ serverId: 'srp-tokyo-01', carId: 'supra-mkv', timeMs: 227_905 });
    assert.equal(record.status, 201);
    assert.equal(record.body.isServerRecord, true);
    assert.equal(record.body.ratingDelta, 85);
    assert.equal(record.body.user.rating, 505);

    const board = await request(app).get(`${API}/leaderboard/srp-tokyo-01?limit=2`).expect(200);
    assert.equal(board.body.length, 2);
    assert.deepEqual([board.body[0].pilot, board.body[0].timeMs], ['ApexPredator_UA', 227_905]);

    const stats = await request(app).get(`${API}/me/stats`).set(auth).expect(200);
    assert.equal(stats.body.bestLap.timeMs, 227_905);
  });

  test('консоль: команда потребує входу і потрапляє в журнал', async () => {
    const { app, agent } = setup();
    await request(app).post(`${API}/logs/command`).send({ command: '/players' }).expect(401);
    const auth = { Authorization: `Bearer ${await signIn(agent)}` };
    await request(app).post(`${API}/logs/command`).set(auth).send({ command: '' }).expect(400);
    await request(app)
      .post(`${API}/logs/command`)
      .set(auth)
      .send({ command: '/players' })
      .expect(201);
    const logs = await request(app).get(`${API}/logs?level=client&limit=5`).expect(200);
    assert.ok(logs.body.some((l) => l.message.endsWith('> /players')));
    assert.ok(logs.body.every((l) => l.level === 'CLIENT'));
  });
});
