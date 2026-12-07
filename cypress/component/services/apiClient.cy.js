import {
  http,
  normalizeError,
  refreshSession,
  setAccessToken,
} from '../../../src/services/apiClient';

describe('apiClient (axios)', () => {
  it('додає Bearer-токен до запитів', () => {
    cy.intercept('GET', '/api/v1/auth/me', { callsign: 'ApexPredator_UA' }).as('me');
    cy.then(() => setAccessToken('abc'));
    cy.then(() => http.get('/auth/me'));
    cy.wait('@me').its('request.headers.authorization').should('eq', 'Bearer abc');
  });

  it('401 → один спільний /auth/refresh → повтор запиту з новим токеном', () => {
    cy.intercept('GET', '/api/v1/me/stats', (req) => {
      if (req.headers.authorization === 'Bearer fresh') req.reply({ totalLaps: 3 });
      else req.reply(401, { code: 'TOKEN_EXPIRED', message: 'Access token expired' });
    }).as('stats');
    cy.intercept('POST', '/api/v1/auth/refresh', (req) =>
      req.reply({ delay: 100, body: { accessToken: 'fresh', user: { callsign: 'x' } } })
    ).as('refresh');
    cy.then(() => setAccessToken('expired'));
    // Два паралельні запити з простроченим токеном
    cy.then(() => Promise.all([http.get('/me/stats'), http.get('/me/stats')])).then((responses) => {
      expect(responses.map((r) => r.data.totalLaps)).to.deep.equal([3, 3]);
    });
    cy.get('@refresh.all').should('have.length', 1);
  });

  it('якщо сесію оновити не вдалося — подія mkv:unauthorized', () => {
    cy.intercept('GET', '/api/v1/me/stats', { statusCode: 401, body: { code: 'TOKEN_EXPIRED' } });
    cy.intercept('POST', '/api/v1/auth/refresh', {
      statusCode: 401,
      body: { code: 'REFRESH_INVALID' },
    });
    const onUnauthorized = cy.spy().as('unauthorized');
    cy.window().then((win) => win.addEventListener('mkv:unauthorized', onUnauthorized));
    cy.then(() => setAccessToken('expired'));
    cy.then(() => http.get('/me/stats').catch((e) => e.response.status)).should('eq', 401);
    cy.get('@unauthorized').should('have.been.calledOnce');
  });

  it('гість (без токена) і запити авторизації не викликають refresh', () => {
    cy.intercept('POST', '/api/v1/auth/login', {
      statusCode: 401,
      body: { code: 'BAD_CREDENTIALS' },
    });
    cy.intercept('POST', '/api/v1/auth/refresh', cy.spy().as('refresh'));
    cy.then(() => http.post('/auth/login', {}).catch((e) => e.response.status)).should('eq', 401);
    cy.then(() => setAccessToken('t'));
    cy.then(() => http.post('/auth/login', {}).catch((e) => e.response.status)).should('eq', 401);
    cy.get('@refresh').should('not.have.been.called');
  });

  it('refreshSession зберігає новий токен', () => {
    cy.intercept('POST', '/api/v1/auth/refresh', { accessToken: 'next', user: {} });
    cy.intercept('GET', '/api/v1/auth/me', {}).as('me');
    cy.then(() => refreshSession());
    cy.then(() => http.get('/auth/me'));
    cy.wait('@me').its('request.headers.authorization').should('eq', 'Bearer next');
  });

  it('normalizeError: відповідь сервера, HTTP без тіла, мережа', () => {
    expect(
      normalizeError({
        response: {
          status: 403,
          data: { code: 'LICENSE_TOO_LOW', message: 'm', fields: { a: 1 } },
        },
      })
    ).to.deep.equal({ status: 403, code: 'LICENSE_TOO_LOW', message: 'm', fields: { a: 1 } });
    expect(normalizeError({ response: { status: 502 } })).to.deep.include({
      status: 502,
      code: 'HTTP_ERROR',
      message: 'HTTP error 502',
    });
    expect(normalizeError(new Error('Network Error'))).to.deep.include({
      status: 0,
      code: 'NETWORK',
    });
  });
});
