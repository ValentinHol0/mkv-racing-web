// Custom Cypress commands for MKV Racing test suite

/**
 * cy.mockApi() — підміняє відповіді MKV API даними з cypress/fixtures/api/*.json
 * (їх знято зі справжнього сервера). Кожен маршрут має alias для cy.wait('@...').
 */
Cypress.Commands.add('mockApi', () => {
  cy.fixture('api/servers.json').then((servers) => {
    cy.intercept({ method: 'GET', pathname: '/api/v1/servers' }, servers).as('servers');
    cy.intercept({ method: 'GET', pathname: /^\/api\/v1\/servers\/[^/]+$/ }, (req) => {
      const server = servers.find((s) => req.url.endsWith(`/servers/${s.id}`));
      if (server) req.reply(server);
      else req.reply(404, { code: 'SERVER_NOT_FOUND', message: 'Server node not found' });
    }).as('server');
  });
  cy.intercept({ method: 'GET', pathname: '/api/v1/cars' }, { fixture: 'api/cars.json' }).as(
    'cars'
  );
  cy.intercept(
    { method: 'GET', pathname: /^\/api\/v1\/leaderboard\// },
    { fixture: 'api/leaderboard.json' }
  ).as('leaderboard');
  cy.intercept({ method: 'GET', pathname: '/api/v1/logs' }, { fixture: 'api/logs.json' }).as(
    'logs'
  );
  cy.intercept({ method: 'GET', pathname: '/api/v1/me/stats' }, { fixture: 'api/stats.json' }).as(
    'stats'
  );
  cy.intercept(
    { method: 'POST', pathname: '/api/v1/auth/refresh' },
    { statusCode: 401, body: { code: 'REFRESH_INVALID', message: 'Session expired' } }
  ).as('refresh');
});

Cypress.Commands.add('loginPilot', (email = 'pilot@mkvracing.com', token = 'MKV-PRO-2026') => {
  cy.window().then((win) => {
    win.localStorage.setItem(
      'mkv-racing-auth',
      JSON.stringify({
        isAuthenticated: true,
        user: {
          name: 'Valentin Holomidov',
          email: email,
          callsign: 'ApexPredator_UA',
          steamId: '76561198000000001',
          role: 'Pro Pilot',
          tier: 'Level 42 Pro Tier',
          safetyScore: 98.4,
          token: token,
        },
      })
    );
  });
});
