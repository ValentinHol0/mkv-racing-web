import React from 'react';
import { App } from '../../src/App';
import { useAppStore } from '../../src/store/useAppStore';

describe('App (маршрутизація та відновлення сесії)', () => {
  beforeEach(() => cy.mockApi());

  it('гість: refresh-cookie немає, відкривається Dashboard зі статусом GUEST', () => {
    cy.mount(<App />);
    cy.wait('@refresh');
    cy.get('[data-testid="dashboard-page"]').should('be.visible');
    cy.contains('GUEST');
    cy.get('footer').should('exist');
  });

  it('відновлює сесію пілота за refresh-cookie після перезавантаження', () => {
    cy.fixture('api/pilot.json').then((user) => {
      cy.intercept('POST', '/api/v1/auth/refresh', { accessToken: 'restored', user }).as('restore');
    });
    cy.mount(<App />);
    cy.wait('@restore');
    cy.contains('ApexPredator_UA');
    cy.contains('ONLINE');
  });

  it('маршрути відкривають відповідні сторінки', () => {
    const routes = {
      '/servers': 'servers-page',
      '/garage': 'garage-page',
      '/statistics': 'statistics-page',
      '/profile': 'profile-page',
      '/logs': 'logs-page',
      '/login': 'auth-page',
      '/auth': 'auth-page',
    };
    Object.entries(routes).forEach(([route, testId]) => {
      cy.mount(<App />, { route });
      cy.get(`[data-testid="${testId}"]`).should('be.visible');
    });
    cy.mount(<App />, { route: '/servers/srp-tokyo-01' });
    cy.contains('NODE IDENTIFIER: srp-tokyo-01');
    cy.mount(<App />, { route: '/no-such-page' });
    cy.contains('Off Track — Sector Not Found');
  });

  it('симуляція телеметрії оновлює швидкість у store', () => {
    cy.mount(<App />);
    cy.wrap(useAppStore).invoke('getState').its('telemetry.speed').should('not.eq', 284);
  });

  it('глобальне вікно входу відкривається з будь-якої сторінки', () => {
    cy.mount(<App />, { route: '/statistics' });
    cy.contains('button', 'Submit Lap').click();
    cy.get('[data-testid="auth-modal"]').should('be.visible');
  });
});
