// Сховище даних API: JSON-файл (server/db.json), який створюється з seed-даних.
// createStore(null) — сховище лише в пам'яті (для автотестів).
import crypto from 'node:crypto';
import fs from 'node:fs';
import { CARS, SERVERS, SEED_USERS, SEED_LAPS, SEED_LOGS } from './data.js';
import { hashPassword } from './auth/passwords.js';

const now = () => new Date().toISOString();
const MAX_LOGS = 500;

export function seedData() {
  const users = SEED_USERS.map(({ password, ...u }) => ({
    ...u,
    id: crypto.randomUUID(),
    passwordHash: hashPassword(password),
    selectedCarId: 'supra-mkv',
    createdAt: now(),
  }));
  const laps = SEED_LAPS.map(([callsign, serverId, carId, timeMs]) => ({
    id: crypto.randomUUID(),
    userId: users.find((u) => u.callsign === callsign).id,
    serverId,
    carId,
    timeMs,
    incidents: 0,
    valid: true,
    createdAt: now(),
  }));
  const logs = SEED_LOGS.map(([level, message], i) => ({ id: i + 1, time: now(), level, message }));
  return { users, laps, logs, sessions: [], refreshTokens: [] };
}

export function createStore(file) {
  const data = file && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : seedData();
  data.refreshTokens ??= []; // db.json з лабораторної №6 ще не мав цієї колекції

  function save() {
    if (!file) return;
    // Запис через тимчасовий файл: обірваний запис не зіпсує db.json
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, file);
  }

  function log(level, message) {
    data.logs.push({ id: (data.logs.at(-1)?.id ?? 0) + 1, time: now(), level, message });
    if (data.logs.length > MAX_LOGS) data.logs.shift();
  }

  save();
  return { data, save, log, cars: CARS, servers: SERVERS };
}
