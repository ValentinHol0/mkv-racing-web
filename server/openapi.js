// Опис MKV Racing API у форматі OpenAPI 3.0. Інтерактивна документація: /api/docs
const json = (schema) => ({ 'application/json': { schema } });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const ok = (description, schema) => ({ description, content: schema ? json(schema) : undefined });
const err = (description) => ({ description, content: json(ref('Error')) });
const body = (schema) => ({ required: true, content: json(schema) });
const bearer = [{ bearerAuth: [] }];
const idParam = (name, example) => ({
  name,
  in: 'path',
  required: true,
  schema: { type: 'string', example },
});

const Error = {
  type: 'object',
  properties: {
    code: { type: 'string', example: 'VALIDATION' },
    message: { type: 'string', example: 'Check the highlighted fields' },
    fields: { type: 'object', additionalProperties: { type: 'string' } },
  },
};

const User = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    name: { type: 'string', example: 'Valentin Holomidov' },
    callsign: { type: 'string', example: 'ApexPredator_UA' },
    email: { type: 'string', example: 'pilot@mkvracing.com' },
    steamId: { type: 'string', nullable: true, example: '76561198000000001' },
    rating: { type: 'integer', example: 420 },
    license: { type: 'string', enum: ['ROOKIE', 'CLUB', 'PRO'] },
    allowedClasses: { type: 'array', items: { type: 'string', enum: ['S', 'A', 'B'] } },
    tier: { type: 'string', example: 'Level 42 Pro Tier' },
    safetyScore: { type: 'number', example: 98.4 },
    selectedCarId: { type: 'string', example: 'supra-mkv' },
  },
};

const AuthResponse = {
  type: 'object',
  description: 'Refresh token приходить окремо — у httpOnly cookie mkv_refresh',
  properties: { accessToken: { type: 'string', description: 'JWT, 15 хв' }, user: ref('User') },
};

const Server = {
  type: 'object',
  properties: {
    id: { type: 'string', example: 'srp-tokyo-01' },
    name: { type: 'string' },
    region: { type: 'string', example: 'Japan (Tokyo C1)' },
    status: { type: 'string', enum: ['online', 'maintenance'] },
    clients: { type: 'integer' },
    maxClients: { type: 'integer' },
    freeSlots: { type: 'integer' },
    ping: { type: 'integer', nullable: true },
    allowedClasses: { type: 'array', items: { type: 'string' } },
  },
};

const Car = {
  type: 'object',
  properties: {
    id: { type: 'string', example: 'supra-mkv' },
    name: { type: 'string' },
    carClass: { type: 'string', enum: ['S', 'A', 'B'] },
    sha256: { type: 'string' },
  },
};

const Lap = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    serverId: { type: 'string' },
    carId: { type: 'string' },
    timeMs: { type: 'integer', example: 227905 },
    incidents: { type: 'integer' },
    valid: { type: 'boolean' },
    createdAt: { type: 'string', format: 'date-time' },
  },
};

const LogEntry = {
  type: 'object',
  properties: {
    id: { type: 'integer' },
    time: { type: 'string', format: 'date-time' },
    level: { type: 'string', example: 'INFO' },
    message: { type: 'string' },
  },
};

export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'MKV Racing API',
    version: '1.1.0',
    description:
      'REST API платформи серверів Assetto Corsa «MKV Racing»: авторизація пілотів, сервери, ' +
      'автопарк, допуск до заїзду, кола, лідерборд і журнал подій.',
  },
  servers: [{ url: '/api/v1' }],
  tags: [
    { name: 'Auth', description: 'Реєстрація, вхід, оновлення сесії' },
    { name: 'Catalog', description: 'Сервери, автопарк, лідерборд' },
    { name: 'Racing', description: 'Дії пілота' },
    { name: 'Logs', description: 'Журнал подій і консоль' },
    { name: 'System' },
  ],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: { Error, User, AuthResponse, Server, Car, Lap, LogEntry },
  },
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Стан API',
        responses: { 200: ok('API працює', { type: 'object' }) },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Реєстрація пілота (ліцензія ROOKIE)',
        requestBody: body({
          type: 'object',
          required: ['email', 'callsign', 'password'],
          properties: {
            email: { type: 'string', example: 'rookie@mkvracing.com' },
            callsign: { type: 'string', example: 'Night_Rookie' },
            password: { type: 'string', example: 'Rookie2026' },
            steamId: { type: 'string', example: '76561198000000099' },
            name: { type: 'string', example: 'New Pilot' },
          },
        }),
        responses: {
          201: ok('Пілота створено, сесію відкрито', ref('AuthResponse')),
          400: err('Помилки валідації по полях'),
          429: err('Забагато спроб'),
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Вхід за email або позивним',
        requestBody: body({
          type: 'object',
          required: ['login', 'password'],
          properties: {
            login: { type: 'string', example: 'pilot@mkvracing.com' },
            password: { type: 'string', example: 'TelemetryToken2026!' },
          },
        }),
        responses: {
          200: ok('Успішний вхід', ref('AuthResponse')),
          400: err('Не заповнені поля'),
          401: err('Невірний логін або пароль'),
          429: err('Забагато спроб'),
        },
      },
    },
    '/auth/steam': {
      post: {
        tags: ['Auth'],
        summary: 'Вхід через Steam (навчальна імітація OpenID 2.0)',
        requestBody: {
          content: json({ type: 'object', properties: { steamId: { type: 'string' } } }),
        },
        responses: {
          200: ok('Успішний вхід', ref('AuthResponse')),
          404: err("SteamID не прив'язаний"),
        },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Новий access token за refresh-cookie (з ротацією refresh token)',
        responses: {
          200: ok('Сесію оновлено', ref('AuthResponse')),
          401: err('Сесія недійсна, прострочена або токен використано повторно'),
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Вихід: відкликає refresh token і видаляє cookie',
        responses: { 204: ok('Сесію завершено') },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Поточний пілот',
        security: bearer,
        responses: { 200: ok('Пілот', ref('User')), 401: err('Немає або прострочений токен') },
      },
    },
    '/servers': {
      get: {
        tags: ['Catalog'],
        summary: 'Сервери з live-станом',
        responses: { 200: ok('Список серверів', { type: 'array', items: ref('Server') }) },
      },
    },
    '/servers/{id}': {
      get: {
        tags: ['Catalog'],
        summary: 'Сервер за ідентифікатором',
        parameters: [idParam('id', 'srp-tokyo-01')],
        responses: { 200: ok('Сервер', ref('Server')), 404: err('Сервер не знайдено') },
      },
    },
    '/cars': {
      get: {
        tags: ['Catalog'],
        summary: 'Автопарк',
        responses: { 200: ok('Список авто', { type: 'array', items: ref('Car') }) },
      },
    },
    '/cars/{id}/verify': {
      post: {
        tags: ['Catalog'],
        summary: 'Перевірка SHA-256 локальних файлів авто',
        parameters: [idParam('id', 'supra-mkv')],
        requestBody: body({
          type: 'object',
          required: ['checksum'],
          properties: { checksum: { type: 'string' } },
        }),
        responses: {
          200: ok('Результат перевірки', { type: 'object' }),
          404: err('Авто не знайдено'),
        },
      },
    },
    '/leaderboard/{serverId}': {
      get: {
        tags: ['Catalog'],
        summary: 'Таблиця лідерів сервера',
        parameters: [
          idParam('serverId', 'srp-tokyo-01'),
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, maximum: 100 } },
        ],
        responses: { 200: ok('Лідерборд', { type: 'array', items: { type: 'object' } }) },
      },
    },
    '/garage/select': {
      post: {
        tags: ['Racing'],
        summary: 'Вибір авто для заїздів (перевірка ліцензії)',
        security: bearer,
        requestBody: body({
          type: 'object',
          required: ['carId'],
          properties: { carId: { type: 'string', example: 'audi-r8' } },
        }),
        responses: {
          200: ok('Оновлений пілот', ref('User')),
          403: err('LICENSE_TOO_LOW'),
        },
      },
    },
    '/servers/{id}/join': {
      post: {
        tags: ['Racing'],
        summary: 'Допуск на сервер: 5 правил і посилання acmanager://',
        security: bearer,
        parameters: [idParam('id', 'srp-tokyo-01')],
        requestBody: {
          content: json({
            type: 'object',
            properties: { carId: { type: 'string' }, checksum: { type: 'string' } },
          }),
        },
        responses: {
          201: ok('Допуск надано', { type: 'object' }),
          403: err('LICENSE_TOO_LOW'),
          409: err('SERVER_OFFLINE / SERVER_FULL'),
          422: err('CLASS_NOT_ALLOWED / CHECKSUM_MISMATCH'),
        },
      },
    },
    '/sessions/current': {
      get: {
        tags: ['Racing'],
        summary: 'Активна ігрова сесія',
        security: bearer,
        responses: { 200: ok('Сесія або null', { type: 'object', nullable: true }) },
      },
    },
    '/sessions/leave': {
      post: {
        tags: ['Racing'],
        summary: 'Вийти з сервера',
        security: bearer,
        responses: { 200: ok('Готово', { type: 'object' }) },
      },
    },
    '/laps': {
      post: {
        tags: ['Racing'],
        summary: 'Зарахування кола (anti-cheat, рейтинг)',
        security: bearer,
        requestBody: body({
          type: 'object',
          required: ['serverId', 'carId', 'timeMs'],
          properties: {
            serverId: { type: 'string', example: 'srp-tokyo-01' },
            carId: { type: 'string', example: 'supra-mkv' },
            timeMs: { type: 'integer', example: 227905 },
            incidents: { type: 'integer', example: 0 },
          },
        }),
        responses: {
          201: ok('Коло збережено', { type: 'object', properties: { lap: ref('Lap') } }),
          400: err('Невірні типи даних'),
          422: err('LAP_TOO_FAST / LAP_TOO_SLOW'),
        },
      },
    },
    '/me/stats': {
      get: {
        tags: ['Racing'],
        summary: 'Статистика пілота',
        security: bearer,
        responses: { 200: ok('Статистика', { type: 'object' }) },
      },
    },
    '/logs': {
      get: {
        tags: ['Logs'],
        summary: 'Журнал подій',
        parameters: [
          { name: 'level', in: 'query', schema: { type: 'string', example: 'WARN' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 100, maximum: 500 } },
        ],
        responses: { 200: ok('Записи журналу', { type: 'array', items: ref('LogEntry') }) },
      },
    },
    '/logs/command': {
      post: {
        tags: ['Logs'],
        summary: 'Консольна команда (/help, /players, /ping, /weather)',
        security: bearer,
        requestBody: body({
          type: 'object',
          required: ['command'],
          properties: { command: { type: 'string', example: '/players' } },
        }),
        responses: { 201: ok('Команда і відповідь', { type: 'array', items: ref('LogEntry') }) },
      },
    },
  },
};
