// Журнал подій сервера та консольні команди.
import { Router } from 'express';
import { runConsoleCommand } from '../logic.js';
import { validate } from '../middleware/validate.js';
import { commandSchema, logsQuerySchema } from '../schemas.js';

export function logsRoutes({ store, auth, serverView }) {
  const router = Router();

  router.get('/logs', validate(logsQuerySchema, 'query'), (req, res) => {
    const { level, limit } = req.query;
    const logs = store.data.logs.filter((l) => !level || level === 'ALL' || l.level === level);
    res.json(logs.slice(-limit));
  });

  router.post('/logs/command', auth, validate(commandSchema), (req, res) => {
    const { command } = req.body;
    store.log('CLIENT', `${req.user.callsign}> ${command}`);
    try {
      const [level, message] = runConsoleCommand(command, {
        servers: store.servers.map((s) => serverView(s.id)),
        user: req.user,
      });
      store.log(level, message);
    } catch (e) {
      store.log('WARN', e.message);
    }
    store.save();
    res.status(201).json(store.data.logs.slice(-2));
  });

  return router;
}
