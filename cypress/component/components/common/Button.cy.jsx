import React from 'react';
import { Button } from '../../../../src/components/common/Button';

describe('Button', () => {
  it('викликає onClick і за замовчуванням має type="button"', () => {
    const onClick = cy.spy().as('click');
    cy.mount(<Button onClick={onClick}>Connect</Button>);
    cy.contains('button', 'Connect').should('have.attr', 'type', 'button').click();
    cy.get('@click').should('have.been.calledOnce');
  });

  it('застосовує варіант, розмір і повну ширину', () => {
    cy.mount(
      <Button variant="secondary" size="sm" fullWidth className="custom">
        Exit
      </Button>
    );
    cy.contains('button', 'Exit')
      .should('have.attr', 'class')
      .and('match', /variant_secondary/)
      .and('match', /size_sm/)
      .and('match', /fullWidth/)
      .and('match', /custom/);
  });

  it('невідомі варіант і розмір замінюються на primary / md', () => {
    cy.mount(
      <Button variant="neon" size="xxl" type="submit">
        Save
      </Button>
    );
    cy.contains('button', 'Save')
      .should('have.attr', 'type', 'submit')
      .and('have.attr', 'class')
      .and('match', /variant_primary/)
      .and('match', /size_md/);
  });

  it('вимкнена кнопка не реагує на натискання', () => {
    const onClick = cy.spy().as('click');
    cy.mount(
      <Button disabled onClick={onClick}>
        Saving...
      </Button>
    );
    cy.contains('button', 'Saving...').should('be.disabled').click({ force: true });
    cy.get('@click').should('not.have.been.called');
  });
});
