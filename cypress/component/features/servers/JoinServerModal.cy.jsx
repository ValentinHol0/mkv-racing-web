import React from 'react';
import { JoinServerModal } from '../../../../src/features/servers/JoinServerModal';
import { apiClient } from '../../../../src/services/apiClient';

describe('JoinServerModal', () => {
  let shuto;
  let georgia;
  let supra;

  beforeEach(() => {
    cy.mockApi();
    cy.fixture('api/servers.json').then(([s, g]) => {
      shuto = s;
      georgia = g;
    });
    cy.fixture('api/cars.json').then((cars) => {
      supra = cars.find((c) => c.id === 'supra-mkv');
    });
    cy.loginAs();
  });

  it('показує сервер, авто пілота і ліцензію', () => {
    cy.mount(<JoinServerModal server={shuto} onClose={() => {}} />);
    cy.wait('@cars');
    cy.contains('26 / 70');
    cy.contains('S · A · B');
    cy.contains('Toyota Supra MKV (A90)');
    cy.contains('CLASS S');
    cy.contains('PRO');
  });

  it('успішний допуск: правильна SHA-256, посилання acmanager:// і копіювання', () => {
    cy.intercept('POST', '/api/v1/servers/srp-tokyo-01/join', {
      fixture: 'api/join-granted.json',
    }).as('join');
    const onJoined = cy.spy().as('joined');
    cy.mount(<JoinServerModal server={shuto} onClose={() => {}} onJoined={onJoined} />);
    cy.wait('@cars');
    cy.get('[data-testid="join-submit-btn"]').click();
    cy.wait('@join').its('request.body').should('deep.equal', {
      serverId: 'srp-tokyo-01',
      carId: 'supra-mkv',
      checksum: supra.sha256,
    });
    cy.get('[data-testid="join-success"]').should('contain', 'PRO license');
    cy.get('@joined').should('have.been.calledOnce');
    cy.get('input[readonly]')
      .invoke('val')
      .should('match', /^acmanager:\/\//);
    cy.window().then((win) => cy.stub(win.navigator.clipboard, 'writeText').resolves().as('copy'));
    cy.contains('button', 'Copy').click();
    cy.get('@copy').should('have.been.calledWithMatch', /^acmanager:\/\//);
    cy.contains('button', 'Copied');
    cy.get('[data-testid="outdated-mod-checkbox"]').should('not.exist');
    cy.stub(apiClient, 'launchAcManager').as('launch');
    cy.contains('button', 'Launch Content Manager').click();
    cy.get('@launch').should('have.been.calledWithMatch', /^acmanager:\/\//);
  });

  it('застарілий мод надсилає іншу контрольну суму і показує CHECKSUM_MISMATCH', () => {
    cy.intercept('POST', '/api/v1/servers/srp-tokyo-01/join', {
      statusCode: 422,
      body: { code: 'CHECKSUM_MISMATCH', message: 'Local car files do not match' },
    }).as('join');
    cy.mount(<JoinServerModal server={shuto} onClose={() => {}} />);
    cy.wait('@cars');
    cy.get('[data-testid="outdated-mod-checkbox"]').check();
    cy.get('[data-testid="join-submit-btn"]').click();
    cy.wait('@join').its('request.body.checksum').should('eq', '0'.repeat(64));
    cy.get('[data-testid="join-error"]').should('contain', 'CHECKSUM_MISMATCH');
  });

  it('клас S не допускається на Georgia', () => {
    cy.intercept('POST', '/api/v1/servers/georgia-tbilisi-02/join', {
      statusCode: 422,
      body: { code: 'CLASS_NOT_ALLOWED', message: 'Class S is not allowed here (allowed: A, B)' },
    });
    cy.mount(<JoinServerModal server={georgia} onClose={() => {}} />);
    cy.wait('@cars');
    cy.get('[data-testid="join-submit-btn"]').click();
    cy.get('[data-testid="join-error"]').should('contain', 'CLASS_NOT_ALLOWED');
  });

  it('без вибраного авто кнопку підключення вимкнено', () => {
    cy.loginAs({ selectedCarId: 'unknown-car' });
    cy.mount(<JoinServerModal server={shuto} onClose={() => {}} />);
    cy.wait('@cars');
    cy.contains('SELECTED CAR').next().should('have.text', '—');
    cy.get('[data-testid="join-submit-btn"]').should('be.disabled');
  });
});
