import React from 'react';
import { ServerDetailPage } from '../../../../src/features/servers/ServerDetailPage';
import { useAppStore } from '../../../../src/store/useAppStore';

const mountDetail = (id) =>
  cy.mount(<ServerDetailPage />, { route: `/servers/${id}`, path: '/servers/:serverId' });

describe('ServerDetailPage', () => {
  beforeEach(() => cy.mockApi());

  it('читає :serverId з URL і показує параметри сервера', () => {
    mountDetail('srp-tokyo-01');
    cy.contains('Loading node telemetry...');
    cy.wait('@server');
    cy.contains('NODE IDENTIFIER: srp-tokyo-01');
    cy.contains('h1', '[MKV] SHUTO REVIVAL');
    cy.contains('44/70 slots');
    cy.contains('28ms');
    cy.contains('40 Hz / 300 meters');
    cy.contains('ONLINE');
  });

  it('невідомий сервер — помилка 404 від API', () => {
    mountDetail('missing-node');
    cy.get('[role="alert"]').should('contain', 'Server node not found');
    cy.get('h1').should('not.exist');
  });

  it('навігація: назад до списку і в гараж', () => {
    mountDetail('srp-tokyo-01');
    cy.contains('button', 'Configure Car in Garage').click();
    cy.get('[data-testid="location"]').should('have.text', '/garage');
    mountDetail('srp-tokyo-01');
    cy.contains('button', 'Back to Servers List').click();
    cy.get('[data-testid="location"]').should('have.text', '/servers');
  });

  it('гість при запуску отримує вікно входу, пілот — вікно підключення', () => {
    mountDetail('srp-tokyo-01');
    cy.contains('button', 'Launch Assetto Corsa').click();
    cy.wrap(useAppStore).invoke('getState').its('isAuthModalOpen').should('eq', true);
    cy.get('[data-testid="join-modal"]').should('not.exist');

    cy.loginAs();
    mountDetail('srp-tokyo-01');
    cy.contains('button', 'Launch Assetto Corsa').click();
    cy.get('[data-testid="join-modal"]').should('be.visible');
    cy.contains('button', 'Close').click();
    cy.get('[data-testid="join-modal"]').should('not.exist');
  });
});
