import React from 'react';
import { ProfilePage } from '../../../../src/features/profile/ProfilePage';
import { useAppStore } from '../../../../src/store/useAppStore';

describe('ProfilePage', () => {
  beforeEach(() => cy.mockApi());

  it('гість бачить демо-профіль і кнопку повторного входу', () => {
    cy.mount(<ProfilePage />);
    cy.contains('h1', 'ApexPredator_UA');
    cy.contains('94.2%');
    cy.contains('Sign in to load your fleet statistics.');
    cy.contains('button', 'Re-authenticate via Steam OpenID').click();
    cy.wrap(useAppStore).invoke('getState').its('isAuthModalOpen').should('eq', true);
  });

  it('пілот: рейтинг, ліцензія, кола та автопарк з API', () => {
    cy.loginAs();
    cy.mount(<ProfilePage />);
    cy.wait('@stats');
    cy.contains('420 RP');
    cy.contains('RATING • MAX LICENSE');
    cy.contains('TOTAL LOGGED').next().should('contain', '2');
    cy.contains('h4', 'Toyota Supra MKV (A90)');
    cy.contains('3:47.905');
    cy.contains('2 Valid Laps');
    cy.contains('button', 'Re-authenticate').should('not.exist');
  });

  it('новий пілот: скільки RP до наступної ліцензії, без кіл', () => {
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/me/stats' },
      { totalLaps: 0, validLaps: 0, bestLap: null, byCar: [], recent: [] }
    );
    cy.loginAs({ callsign: '', rating: 40, tier: 'Level 4 Rookie Tier' });
    cy.mount(<ProfilePage />);
    cy.contains('RATING • 60 TO CLUB');
    cy.contains('VH');
    cy.contains('No valid laps yet — submit one on the Telemetry page.');
  });
});
