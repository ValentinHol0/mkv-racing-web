// Збирання Express-застосунку. createApp не запускає сервер (listen) — тому його
// можна тестувати через supertest зі сховищем у пам'яті.
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import { createTokenService } from './auth/tokens.js';
import { requireAuth } from './middleware/requireAuth.js';
import { errorHandler, notFound, requestLogger } from './middleware/errors.js';
import { createLookups } from './views.js';
import { openapi } from './openapi.js';
import { authRoutes } from './routes/auth.js';
import { catalogRoutes } from './routes/catalog.js';
import { racingRoutes } from './routes/racing.js';
import { logsRoutes } from './routes/logs.js';

export function createApp({ store, config }) {
  const tokens = createTokenService({ store, config });
  const ctx = {
    store,
    config,
    tokens,
    auth: requireAuth({ store, tokens }),
    ...createLookups(store),
  };

  const app = express();
  app.use(helmet());
  app.use(cors({ origin: config.clientOrigin, credentials: true }));
  if (config.logRequests) app.use(requestLogger);
  app.use(express.json({ limit: '20kb' }));
  app.use(cookieParser());
  if (config.delayMs > 0)
    app.use('/api/v1', (_req, _res, next) => setTimeout(next, config.delayMs));

  const api = express.Router();
  api.get('/health', (_req, res) =>
    res.json({
      status: 'ok',
      uptimeSec: Math.round(process.uptime()),
      version: openapi.info.version,
    })
  );
  api.get('/openapi.json', (_req, res) => res.json(openapi));
  api.use('/auth', authRoutes(ctx));
  api.use(catalogRoutes(ctx));
  api.use(racingRoutes(ctx));
  api.use(logsRoutes(ctx));

  app.use('/api/v1', api);
  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(openapi, { customSiteTitle: 'MKV Racing API' })
  );
  app.use('/api', notFound);
  app.use(errorHandler);
  return app;
}
