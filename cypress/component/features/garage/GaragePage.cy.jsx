import React from 'react';
import { GaragePage } from '../../../../src/features/garage/GaragePage';
import { useAppStore } from '../../../../src/store/useAppStore';

describe('GaragePage', () => {
  beforeEach(() => cy.mockApi());

  it('показує стан завантаження, а потім автопарк з API', () => {
    cy.intercept({ method: 'GET', pathname: '/api/v1/cars' }, (req) =>
      req.reply({ delay: 300, fixture: 'api/cars.json' })
    );
    cy.mount(<GaragePage />);
    cy.contains('Loading fleet catalog...');
    cy.contains('h2', 'Toyota Supra MKV (A90)');
    cy.contains('720 HP');
    cy.contains('3.1 s (0-100)');
    cy.contains('SHA-256: 9e4b78912d08a9012fce4589d31190bc1f');
  });

  it('помилка завантаження автопарку', () => {
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/cars' },
      { statusCode: 500, body: { code: 'INTERNAL', message: 'Fleet catalog unavailable' } }
    );
    cy.mount(<GaragePage />);
    cy.get('[role="alert"]').should('contain', 'Fleet catalog unavailable');
  });

  it('перемикання авто та лівреї', () => {
    cy.mount(<GaragePage />);
    cy.contains('button', 'Audi R8 V10 Performance').click();
    cy.contains('h2', 'Audi R8 V10 Performance');
    cy.contains('Active Livery').should('contain', 'Suzuka Grey');
    cy.contains('button', 'Vegas Yellow').click();
    cy.contains('Active Livery').should('contain', 'Vegas Yellow');
  });

  it('перевірка SHA-256: збіг і розбіжність', () => {
    cy.intercept('POST', '/api/v1/cars/supra-mkv/verify', (req) =>
      req.reply({
        delay: 200,
        body: { carId: 'supra-mkv', matched: false, status: 'CHECKSUM_MISMATCH' },
      })
    ).as('verify');
    cy.mount(<GaragePage />);
    cy.contains('button', 'Re-verify SHA-256').click();
    cy.contains('Verifying Hashes...');
    cy.wait('@verify').its('request.body.checksum').should('have.length', 64);
    cy.contains('SHA-256 MISMATCH');
  });

  it('гість при виборі авто отримує вікно входу', () => {
    cy.mount(<GaragePage />);
    cy.get('[data-testid="select-car-btn"]').click();
    cy.wrap(useAppStore).invoke('getState').its('isAuthModalOpen').should('eq', true);
  });

  it('пілот обирає авто для заїздів', () => {
    cy.fixture('api/pilot.json').then((pilot) => {
      cy.intercept('POST', '/api/v1/garage/select', { ...pilot, selectedCarId: 'audi-r8' }).as(
        'select'
      );
    });
    cy.loginAs();
    cy.mount(<GaragePage />);
    cy.contains('Class S • RACE CAR');
    cy.get('[data-testid="select-car-btn"]')
      .should('be.disabled')
      .and('contain', 'Selected for Racing');
    cy.contains('button', 'Audi R8 V10 Performance').click();
    cy.get('[data-testid="select-car-btn"]').click();
    cy.wait('@select').its('request.body').should('deep.equal', { carId: 'audi-r8' });
    cy.contains('Audi R8 V10 Performance is now your race car');
    cy.contains('Class A • RACE CAR');
  });

  it('ліцензія ROOKIE блокує клас S; помилка сервера показується', () => {
    cy.intercept('POST', '/api/v1/garage/select', {
      statusCode: 403,
      body: { code: 'LICENSE_TOO_LOW', message: 'Rookie license does not unlock class A' },
    });
    cy.loginAs({ license: 'ROOKIE', allowedClasses: ['B'], selectedCarId: 'bmw-m5cs' });
    cy.mount(<GaragePage />);
    cy.contains('button', 'Toyota Supra MKV (A90)').click();
    cy.contains('Class S requires a higher license');
    cy.get('[data-testid="select-car-btn"]').should('be.disabled');
    // Підробимо дозвіл на клієнті — сервер однаково відхилить вибір
    cy.then(() => useAppStore.getState().updateUser({ allowedClasses: ['A', 'B'] }));
    cy.contains('button', 'Audi R8 V10 Performance').click();
    cy.get('[data-testid="select-car-btn"]').click();
    cy.get('[role="alert"]').should('contain', 'does not unlock class A');
  });
});
