// Схеми вхідних даних (zod). Бізнес-правила (діапазон часу кола, ліцензії тощо)
// перевіряє server/logic.js, а тут — лише форма і типи запиту.
import { z } from 'zod';

const STEAM_ID = /^7656\d{13}$/;

export const loginSchema = z.object({
  login: z
    .string({ error: 'Enter your email or callsign' })
    .trim()
    .min(1, 'Enter your email or callsign'),
  password: z.string({ error: 'Enter your security token' }).min(1, 'Enter your security token'),
});

export const steamSchema = z.object({
  steamId: z.string().regex(STEAM_ID, 'SteamID64 must be 17 digits starting with 7656').optional(),
});

export const selectCarSchema = z.object({
  carId: z.string({ error: 'carId is required' }).min(1, 'carId is required'),
});

export const verifySchema = z.object({
  checksum: z.string({ error: 'checksum is required' }).min(1, 'checksum is required'),
});

export const joinSchema = z.object({
  carId: z.string().min(1).optional(),
  checksum: z.string().optional(),
});

export const lapSchema = z.object({
  serverId: z.string({ error: 'serverId is required' }).min(1, 'serverId is required'),
  carId: z.string({ error: 'carId is required' }).min(1, 'carId is required'),
  timeMs: z
    .number({ error: 'timeMs must be a number of milliseconds' })
    .int('timeMs must be an integer')
    .positive('timeMs must be positive'),
  incidents: z.number().int().min(0, 'incidents cannot be negative').max(99).default(0),
});

export const logsQuerySchema = z.object({
  level: z.string().toUpperCase().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

export const leaderboardQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const commandSchema = z.object({
  command: z.string({ error: 'Enter a command' }).trim().min(1, 'Enter a command').max(200),
});
