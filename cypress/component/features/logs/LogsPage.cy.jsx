import React from 'react';
import { LogsPage } from '../../../../src/features/logs/LogsPage';
import { useAppStore } from '../../../../src/store/useAppStore';

describe('LogsPage', () => {
  beforeEach(() => cy.mockApi());

  it('показує журнал з API з бейджами рівнів', () => {
    cy.mount(<LogsPage />);
    cy.wait('@logs').its('request.url').should('include', 'level=ALL');
    cy.contains('AssettoServer v0.1.77 listening');
    cy.contains('PASS');
    cy.contains('WARN');
    cy.contains('13:58:16.669');
  });

  it('фільтр рівня передається на сервер', () => {
    cy.mount(<LogsPage />);
    cy.wait('@logs');
    cy.contains('button', 'WARN').click();
    cy.wait('@logs').its('request.url').should('include', 'level=WARN');
    cy.contains('button', 'CHECKSUM').click();
    cy.wait('@logs').its('request.url').should('include', 'level=CHECKSUM');
  });

  it('невідомі рівні та команди клієнта мають власні бейджі', () => {
    cy.intercept({ method: 'GET', pathname: '/api/v1/logs' }, [
      { id: 1, time: '2026-12-07T10:00:00.000Z', level: 'CLIENT', message: 'pilot> /help' },
      { id: 2, time: '2026-12-07T10:00:01.000Z', level: 'DEBUG', message: 'debug line' },
    ]);
    cy.mount(<LogsPage />);
    cy.contains('EXEC');
    cy.contains('DEBUG');
  });

  it('гість не може надіслати команду; порожня команда ігнорується', () => {
    cy.mount(<LogsPage />);
    cy.contains('button', 'Send').click();
    cy.wrap(useAppStore).invoke('getState').its('isAuthModalOpen').should('eq', false);
    cy.get('input[placeholder^="Type server command"]').type('/players');
    cy.contains('button', 'Send').click();
    cy.wrap(useAppStore).invoke('getState').its('isAuthModalOpen').should('eq', true);
  });

  it('пілот надсилає команду, журнал оновлюється', () => {
    cy.intercept('POST', '/api/v1/logs/command', { statusCode: 201, body: [] }).as('command');
    cy.loginAs();
    cy.mount(<LogsPage />);
    cy.wait('@logs');
    cy.get('input[placeholder^="Type server command"]').type('/players{enter}');
    cy.wait('@command').its('request.body').should('deep.equal', { command: '/players' });
    cy.wait('@logs');
    cy.get('input[placeholder^="Type server command"]').should('have.value', '');
  });

  it('помилка команди показується', () => {
    cy.intercept('POST', '/api/v1/logs/command', {
      statusCode: 400,
      body: { code: 'VALIDATION', message: 'Enter a command' },
    });
    cy.loginAs();
    cy.mount(<LogsPage />);
    cy.get('input[placeholder^="Type server command"]').type('/x{enter}');
    cy.get('[role="alert"]').should('contain', 'Enter a command');
  });
});
