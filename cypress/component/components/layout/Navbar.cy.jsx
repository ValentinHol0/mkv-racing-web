import React from 'react';
import { Navbar } from '../../../../src/components/layout/Navbar';
import { useAppStore } from '../../../../src/store/useAppStore';

describe('Navbar', () => {
  it('гість бачить усі розділи, статус GUEST і кнопку входу', () => {
    cy.mount(<Navbar />);
    ['Dashboard', 'Servers', 'Garage', 'Telemetry', 'Pilot Profile', 'Console Logs'].forEach(
      (label) => cy.contains('nav a', label)
    );
    cy.contains('GUEST');
    cy.get('[data-testid="open-auth-btn"]').click();
    cy.get('[data-testid="location"]').should('have.text', '/login');
  });

  it('підсвічує активний розділ і переходить за посиланням', () => {
    cy.mount(<Navbar />, { route: '/garage' });
    cy.contains('nav a', 'Garage')
      .should('have.attr', 'class')
      .and('match', /navLinkActive/);
    cy.contains('nav a', 'Console Logs').click();
    cy.get('[data-testid="location"]').should('have.text', '/logs');
    cy.contains('nav a', 'Console Logs')
      .should('have.attr', 'class')
      .and('match', /navLinkActive/);
  });

  it('авторизований пілот бачить позивний і рівень; Exit завершує сесію на сервері', () => {
    cy.intercept('POST', '/api/v1/auth/logout', { statusCode: 204 }).as('logout');
    cy.loginAs();
    cy.mount(<Navbar />);
    cy.contains('ApexPredator_UA');
    cy.contains('Level 42 Pro Tier');
    cy.contains('ONLINE');
    cy.get('[data-testid="logout-btn"]').click();
    cy.wait('@logout');
    cy.contains('GUEST');
    cy.wrap(useAppStore).invoke('getState').its('isAuthenticated').should('eq', false);
  });

  it('без позивного показує ім’я та рівень за замовчуванням', () => {
    cy.loginAs({ callsign: '', tier: '' });
    cy.mount(<Navbar />);
    cy.contains('Valentin Holomidov');
    cy.contains('Level 42 Pro Tier');
  });

  it('вихід спрацьовує навіть коли API недоступний', () => {
    cy.intercept('POST', '/api/v1/auth/logout', { forceNetworkError: true });
    cy.loginAs();
    cy.mount(<Navbar />);
    cy.get('[data-testid="logout-btn"]').click();
    cy.contains('GUEST');
  });
});
