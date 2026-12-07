import React from 'react';
import { StatisticsPage } from '../../../../src/features/statistics/StatisticsPage';
import { useAppStore } from '../../../../src/store/useAppStore';

describe('StatisticsPage', () => {
  beforeEach(() => cy.mockApi());

  it('гість: підказка увійти, діапазон часу кола для сервера', () => {
    cy.mount(<StatisticsPage />);
    cy.wait('@servers');
    cy.contains('Sign in to see your records');
    cy.contains('Valid range 3:30.000 – 10:00.000');
    cy.get('select').select('Georgia (Tbilisi)');
    cy.contains('Valid range 2:00.000 – 8:00.000');
    cy.contains('GUEST');
  });

  it('гість при відправці кола отримує вікно входу', () => {
    cy.mount(<StatisticsPage />);
    cy.contains('button', 'Submit Lap').click();
    cy.wrap(useAppStore).invoke('getState').its('isAuthModalOpen').should('eq', true);
  });

  it('пілот бачить рекорд і статистику з API', () => {
    cy.loginAs();
    cy.mount(<StatisticsPage />);
    cy.wait('@stats');
    cy.contains('3:47.905');
    cy.contains('Personal Record • Toyota Supra MKV (A90)');
    cy.contains('98.4%');
    cy.contains('2 valid of 2 logged laps');
    cy.contains('420 RP');
  });

  it('пілот без кіл на Shuto', () => {
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/me/stats' },
      { totalLaps: 0, validLaps: 0, bestLap: null, byCar: [], recent: [] }
    );
    cy.loginAs();
    cy.mount(<StatisticsPage />);
    cy.contains('No valid laps on Shuto yet');
  });

  it('перевіряє формат часу кола до відправки', () => {
    cy.loginAs();
    cy.mount(<StatisticsPage />);
    cy.get('[data-testid="lap-time-input"]').type('3.47');
    cy.contains('button', 'Submit Lap').click();
    cy.get('[role="alert"]').should('contain', 'Lap time format: m:ss.mmm');
  });

  it('рекорд сервера: +85 RP, рейтинг пілота оновлюється', () => {
    cy.intercept('POST', '/api/v1/laps', (req) =>
      req.reply({ delay: 200, fixture: 'api/lap-record.json' })
    ).as('lap');
    cy.loginAs();
    cy.mount(<StatisticsPage />);
    cy.get('[data-testid="lap-time-input"]').type('3:47.905');
    cy.get('#lap-incidents-input').clear().type('0');
    cy.contains('button', 'Submit Lap').click();
    cy.contains('Validating Lap...');
    cy.wait('@lap').its('request.body').should('deep.equal', {
      serverId: 'srp-tokyo-01',
      carId: 'supra-mkv',
      timeMs: 227905,
      incidents: 0,
    });
    cy.contains('Lap 3:47.905 counted: +85 RP • NEW SERVER RECORD');
    cy.contains('505 RP');
    cy.get('[data-testid="lap-time-input"]').should('have.value', '');
  });

  it('особистий рекорд, невалідне коло і відмова anti-cheat', () => {
    cy.fixture('api/lap-record.json').then((record) => {
      cy.intercept('POST', '/api/v1/laps', {
        ...record,
        isServerRecord: false,
        ratingDelta: 35,
      }).as('pb');
    });
    cy.loginAs();
    cy.mount(<StatisticsPage />);
    cy.get('[data-testid="lap-time-input"]').type('3:47.905');
    cy.contains('button', 'Submit Lap').click();
    cy.wait('@pb');
    cy.contains('+35 RP • personal best');

    cy.fixture('api/lap-record.json').then((record) => {
      cy.intercept('POST', '/api/v1/laps', {
        ...record,
        valid: false,
        isServerRecord: false,
        isPersonalBest: false,
        ratingDelta: -5,
      });
    });
    cy.get('[data-testid="lap-time-input"]').type('3:50.000');
    cy.contains('button', 'Submit Lap').click();
    cy.contains('Lap invalidated (too many incidents): -5 RP');

    cy.intercept('POST', '/api/v1/laps', {
      statusCode: 422,
      body: { code: 'LAP_TOO_FAST', message: 'Lap time is physically impossible' },
    });
    cy.get('select').select('Georgia (Tbilisi)');
    cy.get('[data-testid="lap-time-input"]').type('1:05.000');
    cy.contains('button', 'Submit Lap').click();
    cy.get('[role="alert"]').should('contain', 'physically impossible');
  });
});
