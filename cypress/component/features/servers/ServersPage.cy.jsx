import React from 'react';
import { ServersPage } from '../../../../src/features/servers/ServersPage';

describe('ServersPage', () => {
  beforeEach(() => {
    cy.mockApi();
    cy.mount(<ServersPage />, { route: '/servers' });
    cy.wait('@servers');
  });

  it('рахує загальну статистику кластера з даних API', () => {
    cy.contains('TOTAL ONLINE PILOTS').next().should('have.text', '74 / 240');
    cy.contains('AVERAGE LATENCY').next().should('have.text', '29 ms');
    cy.get('[data-testid="server-card"]').should('have.length', 2);
  });

  it('фільтрує сервери за регіоном', () => {
    cy.contains('button', 'Japan SRP').click();
    cy.get('[data-testid="server-card"]').should('have.length', 1).and('contain', 'SHUTO');
    cy.contains('button', 'Georgia Tbilisi').click();
    cy.get('[data-testid="server-card"]').should('have.length', 1).and('contain', 'GEORGIA');
    cy.contains('button', 'All Nodes').click();
    cy.get('[data-testid="server-card"]').should('have.length', 2);
  });
});

describe('ServersPage — порожній кластер і помилка', () => {
  it('без серверів середній пінг 0, помилка API показується', () => {
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/servers' },
      { statusCode: 500, body: { code: 'INTERNAL', message: 'Internal server error' } }
    );
    cy.mount(<ServersPage />);
    cy.contains('AVERAGE LATENCY').next().should('have.text', '0 ms');
    cy.get('[role="alert"]').should('contain', 'Internal server error');
  });
});
