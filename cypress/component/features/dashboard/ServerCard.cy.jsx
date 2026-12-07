import React from 'react';
import { ServerCard } from '../../../../src/features/dashboard/ServerCard';
import { useAppStore } from '../../../../src/store/useAppStore';

describe('ServerCard', () => {
  let shuto;
  beforeEach(() => {
    cy.fixture('api/servers.json').then((servers) => {
      shuto = servers[0];
    });
  });

  it('показує назву, слоти, пінг, tick rate і погоду', () => {
    cy.mount(<ServerCard server={shuto} />);
    cy.get('[data-testid="server-name"]').should('have.text', shuto.name);
    cy.get('[data-testid="server-clients"]')
      .should('contain.text', '44/70')
      .and('contain', '(170)');
    cy.get('[data-testid="server-ping"]').should('have.text', '28 ms');
    cy.contains('40 Hz');
    cy.contains(shuto.weather);
    cy.contains('63% Capacity');
  });

  it('колір смуги навантаження залежить від заповненості', () => {
    cy.mount(<ServerCard server={{ ...shuto, clients: 10 }} />);
    cy.get('[class*="loadBar"]')
      .should('have.attr', 'class')
      .and('match', /loadGreen/);
    cy.mount(<ServerCard server={{ ...shuto, clients: 40 }} />);
    cy.get('[class*="loadBar"]')
      .should('have.attr', 'class')
      .and('match', /loadYellow/);
    cy.mount(<ServerCard server={{ ...shuto, clients: 69, weather: null, maxSlots: null }} />);
    cy.get('[class*="loadBar"]')
      .should('have.attr', 'class')
      .and('match', /loadRed/);
    cy.contains('Pure 3.10');
    cy.contains('(170)');
  });

  it('без сервера нічого не рендерить', () => {
    cy.mount(<ServerCard server={null} />);
    cy.get('[data-testid="server-card"]').should('not.exist');
  });

  it('onConnect отримує сервер', () => {
    const onConnect = cy.spy().as('connect');
    cy.mount(<ServerCard server={shuto} onConnect={onConnect} />);
    cy.get('[data-testid="connect-button"]').click();
    cy.get('@connect').should('have.been.calledOnceWith', shuto);
  });

  it('гість при підключенні отримує вікно входу', () => {
    cy.mount(<ServerCard server={shuto} />);
    cy.get('[data-testid="connect-button"]').click();
    cy.wrap(useAppStore).invoke('getState').its('isAuthModalOpen').should('eq', true);
    cy.get('[data-testid="join-modal"]').should('not.exist');
  });

  it('пілот відкриває вікно підключення і закриває його', () => {
    cy.mockApi();
    cy.loginAs();
    cy.mount(<ServerCard server={shuto} />);
    cy.get('[data-testid="connect-button"]').click();
    cy.get('[data-testid="join-modal"]').should('be.visible');
    cy.contains('button', 'Close').click();
    cy.get('[data-testid="join-modal"]').should('not.exist');
  });

  it('кнопка Telemetry відкриває сторінку сервера', () => {
    cy.mount(<ServerCard server={shuto} />);
    cy.get('[data-testid="server-detail-button"]').click();
    cy.get('[data-testid="location"]').should('have.text', '/servers/srp-tokyo-01');
  });
});
