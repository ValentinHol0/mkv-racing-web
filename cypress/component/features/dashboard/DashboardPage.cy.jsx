import React from 'react';
import { DashboardPage } from '../../../../src/features/dashboard/DashboardPage';

describe('DashboardPage', () => {
  it('показує сервери, радар і лідерборд з API', () => {
    cy.mockApi();
    cy.mount(<DashboardPage />);
    cy.wait(['@servers', '@leaderboard']);
    cy.get('[data-testid="server-card"]').should('have.length', 2);
    cy.contains('44 BLIPS');
    cy.contains('#1')
      .parent()
      .parent()
      .should('contain', 'ApexPredator_UA')
      .and('contain', '3:48.210');
    cy.contains('BayshoreDrifter');
    cy.contains('LIVE SPEED');
  });

  it('оновлює сервери кожні 5 секунд (polling)', () => {
    cy.clock();
    cy.mockApi();
    cy.mount(<DashboardPage />);
    cy.wait('@servers');
    cy.tick(5000);
    cy.wait('@servers');
    cy.get('@servers.all').should('have.length', 2);
  });

  it('стани завантаження, порожнього лідерборду та помилки', () => {
    cy.intercept({ method: 'GET', pathname: '/api/v1/servers' }, (req) => {
      req.reply({
        delay: 400,
        statusCode: 500,
        body: { code: 'INTERNAL', message: 'Cluster is down' },
      });
    });
    cy.intercept({ method: 'GET', pathname: /leaderboard/ }, []);
    cy.mount(<DashboardPage />);
    cy.contains('Fetching cluster telemetry...');
    cy.contains('No valid laps yet');
    cy.get('[role="alert"]').should('contain', 'Cluster is down');
    cy.contains('— BLIPS');
  });

  it('помилка мережі показує підказку про запуск API', () => {
    cy.intercept({ method: 'GET', pathname: '/api/v1/servers' }, { forceNetworkError: true });
    cy.intercept({ method: 'GET', pathname: /leaderboard/ }, []);
    cy.mount(<DashboardPage />);
    cy.get('[role="alert"]').should('contain', 'MKV API is unreachable');
  });
});
