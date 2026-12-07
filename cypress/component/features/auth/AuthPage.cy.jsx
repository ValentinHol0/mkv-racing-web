import React from 'react';
import { AuthPage } from '../../../../src/features/auth/AuthPage';

describe('AuthPage', () => {
  beforeEach(() => {
    cy.fixture('api/pilot.json').then((user) => {
      cy.intercept('POST', '/api/v1/auth/login', { accessToken: 't', user }).as('login');
      cy.intercept('POST', '/api/v1/auth/steam', { accessToken: 't', user }).as('steam');
    });
    cy.mount(<AuthPage />, { route: '/login' });
  });

  it('перевіряє поля форми входу', () => {
    cy.get('[data-testid="page-submit-login-btn"]').click();
    cy.contains('Pilot email or callsign is required');
    cy.contains('Password or security token is required');
    cy.get('[data-testid="page-email-input"]').type('not an email');
    cy.get('[data-testid="page-password-input"]').type('123');
    cy.get('[data-testid="page-submit-login-btn"]').click();
    cy.contains('Enter a valid email address or callsign');
    cy.contains('Security token must be at least 6 characters');
  });

  it('демо-дані заповнюють форму, вхід переводить на головну', () => {
    cy.get('[data-testid="quick-fill-btn"]').click();
    cy.get('[data-testid="page-email-input"]').should('have.value', 'pilot@mkvracing.com');
    cy.get('[data-testid="page-submit-login-btn"]').click();
    cy.wait('@login').its('request.body.login').should('eq', 'pilot@mkvracing.com');
    cy.get('[data-testid="location"]').should('have.text', '/');
  });

  it('дозволяє входити за позивним (без email)', () => {
    cy.get('[data-testid="page-email-input"]').type('ApexPredator_UA');
    cy.get('[data-testid="page-password-input"]').type('TelemetryToken2026!');
    cy.get('[data-testid="page-submit-login-btn"]').click();
    cy.wait('@login').its('request.body.login').should('eq', 'ApexPredator_UA');
  });

  it('вхід через Steam', () => {
    cy.get('[data-testid="page-steam-login-btn"]').click();
    cy.wait('@steam');
    cy.get('[data-testid="location"]').should('have.text', '/');
  });

  it('реєстрація: перевірка позивного і помилки полів від сервера', () => {
    cy.intercept('POST', '/api/v1/auth/register', {
      statusCode: 400,
      body: {
        code: 'VALIDATION',
        message: 'Check the highlighted fields',
        fields: { email: 'This email is already registered' },
      },
    }).as('register');
    cy.get('[data-testid="toggle-register-btn"]').click();
    cy.contains('NEW PILOT LICENSE');
    cy.get('[data-testid="page-email-input"]').type('pilot@mkvracing.com');
    cy.get('[data-testid="page-callsign-input"]').type('x!');
    cy.get('[data-testid="page-password-input"]').type('Rookie2026');
    cy.get('[data-testid="page-submit-login-btn"]').click();
    cy.contains('Callsign: 3-20 chars, letters, digits or _');

    cy.get('[data-testid="page-callsign-input"]').clear().type('Night_Rookie');
    cy.get('[data-testid="page-submit-login-btn"]').click();
    cy.wait('@register').its('request.body').should('deep.equal', {
      email: 'pilot@mkvracing.com',
      callsign: 'Night_Rookie',
      password: 'Rookie2026',
    });
    cy.get('[data-testid="page-auth-error"]').should('contain', 'Check the highlighted fields');
    cy.contains('This email is already registered');

    cy.get('[data-testid="toggle-register-btn"]').click();
    cy.contains('COCKPIT ACCESS');
    cy.get('[data-testid="page-callsign-input"]').should('not.exist');
  });

  it('посилання повертає до списку серверів', () => {
    cy.contains('a', 'Browse Public Nodes').click();
    cy.get('[data-testid="location"]').should('have.text', '/servers');
  });
});
