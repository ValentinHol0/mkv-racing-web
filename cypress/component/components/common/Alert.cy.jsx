import React from 'react';
import { Alert } from '../../../../src/components/common/Alert';

describe('Alert', () => {
  it('за замовчуванням показує помилку з роллю alert', () => {
    cy.mount(<Alert data-testid="alert">SERVER_FULL — No free slots</Alert>);
    cy.get('[role="alert"]')
      .should('contain.text', 'SERVER_FULL — No free slots')
      .and('have.attr', 'data-testid', 'alert')
      .and('have.attr', 'class')
      .and('match', /error/);
  });

  it('варіант success має інший стиль та іконку', () => {
    cy.mount(<Alert variant="success">Access granted</Alert>);
    cy.get('[role="alert"]')
      .should('have.attr', 'class')
      .and('match', /success/);
    cy.get('[role="alert"] svg').should('have.length', 1);
  });
});
