import React from 'react';
import { AuthModal } from '../../../../src/features/auth/AuthModal';
import { useAppStore } from '../../../../src/store/useAppStore';

describe('AuthModal', () => {
  beforeEach(() => {
    cy.fixture('api/pilot.json').then((user) => {
      cy.intercept('POST', '/api/v1/auth/login', { accessToken: 'test.token', user }).as('login');
      cy.intercept('POST', '/api/v1/auth/steam', { accessToken: 'test.token', user }).as('steam');
    });
  });

  it('перевіряє порожні поля і не надсилає запит', () => {
    const onLoginSuccess = cy.spy().as('success');
    cy.mount(<AuthModal isOpen onClose={() => {}} onLoginSuccess={onLoginSuccess} />);
    cy.get('[data-testid="login-submit-btn"]').click();
    cy.contains('Email is required');
    cy.contains('Password is required');
    cy.get('@success').should('not.have.been.called');
  });

  it('перевіряє формат email і довжину пароля', () => {
    cy.mount(<AuthModal isOpen onClose={() => {}} />);
    // pilot@mkv проходить вбудовану перевірку type="email", але не нашу (немає домену)
    cy.get('[data-testid="email-input"]').type('pilot@mkv');
    cy.get('[data-testid="password-input"]').type('123');
    cy.get('[data-testid="login-submit-btn"]').click();
    cy.contains('Invalid email address format');
    cy.contains('Password must be at least 6 characters');
  });

  it('успішний вхід: запит до API, пілот у store, вікно закривається', () => {
    const onLoginSuccess = cy.spy().as('success');
    const onClose = cy.spy().as('close');
    cy.mount(<AuthModal isOpen onClose={onClose} onLoginSuccess={onLoginSuccess} />);
    cy.get('[data-testid="email-input"]').type('pilot@mkvracing.com');
    cy.get('[data-testid="password-input"]').type('SecretPassword123');
    cy.get('[data-testid="login-submit-btn"]').click();
    cy.wait('@login')
      .its('request.body')
      .should('deep.equal', { login: 'pilot@mkvracing.com', password: 'SecretPassword123' });
    cy.get('@success').should('have.been.calledWithMatch', { callsign: 'ApexPredator_UA' });
    cy.get('@close').should('have.been.calledOnce');
    cy.wrap(useAppStore).invoke('getState').its('user.callsign').should('eq', 'ApexPredator_UA');
  });

  it('показує помилку API для невірного пароля', () => {
    cy.intercept('POST', '/api/v1/auth/login', {
      statusCode: 401,
      body: { code: 'BAD_CREDENTIALS', message: 'Invalid email/callsign or security token' },
    });
    cy.mount(<AuthModal isOpen onClose={() => {}} />);
    cy.get('[data-testid="email-input"]').type('pilot@mkvracing.com');
    cy.get('[data-testid="password-input"]').type('WrongPass1');
    cy.get('[data-testid="login-submit-btn"]').click();
    cy.get('[data-testid="auth-error"]').should('contain', 'Invalid email/callsign');
  });

  it('вхід через Steam', () => {
    const onLoginSuccess = cy.spy().as('success');
    cy.mount(<AuthModal isOpen onClose={() => {}} onLoginSuccess={onLoginSuccess} />);
    cy.get('[data-testid="steam-sso-btn"]').click();
    cy.wait('@steam');
    cy.get('@success').should('have.been.called');
  });

  it('без props відкривається і закривається через глобальний store', () => {
    cy.mount(<AuthModal />);
    cy.get('[data-testid="auth-modal"]').should('not.exist');
    cy.then(() => useAppStore.getState().openAuthModal());
    cy.get('[data-testid="auth-modal"]').should('be.visible');
    cy.get('[data-testid="cancel-btn"]').click();
    cy.get('[data-testid="auth-modal"]').should('not.exist');
  });
});
