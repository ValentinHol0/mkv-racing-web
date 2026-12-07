import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { NotFoundPage } from '../../../src/pages/NotFoundPage';

describe('NotFoundPage', () => {
  it('показує код 404 і повертає на головну', () => {
    cy.mount(<NotFoundPage />, { route: '/no-such-sector' });
    cy.contains('404');
    cy.contains('Off Track — Sector Not Found');
    cy.contains('button', 'Return To Cockpit').click();
    cy.get('[data-testid="location"]').should('have.text', '/');
  });

  it('кнопка Go Back повертає на попередню сторінку історії', () => {
    cy.mount(
      <Routes>
        <Route path="/servers" element={<p>Servers list</p>} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>,
      { history: ['/servers', '/servers-typo'] }
    );
    cy.contains('button', 'Go Back').click();
    cy.get('[data-testid="location"]').should('have.text', '/servers');
    cy.contains('Servers list');
  });
});
