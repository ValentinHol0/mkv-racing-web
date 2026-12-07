import React from 'react';
import { Badge } from '../../../../src/components/common/Badge';

describe('Badge', () => {
  it('показує текст і клас варіанта', () => {
    cy.mount(<Badge variant="online">ONLINE</Badge>);
    cy.contains('ONLINE')
      .should('have.attr', 'class')
      .and('match', /variant_online/);
  });

  it('невідомий варіант замінюється на default, dot додає індикатор', () => {
    cy.mount(
      <Badge variant="unknown" dot className="extra" data-testid="badge">
        GUEST
      </Badge>
    );
    cy.get('[data-testid="badge"]')
      .should('have.attr', 'class')
      .and('match', /variant_default/)
      .and('match', /extra/);
    cy.get('[data-testid="badge"] span').should('have.length', 1);
  });

  it('без dot індикатора немає', () => {
    cy.mount(<Badge data-testid="badge">PRO</Badge>);
    cy.get('[data-testid="badge"] span').should('not.exist');
  });
});
