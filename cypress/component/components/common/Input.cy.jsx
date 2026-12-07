import React, { useState } from 'react';
import { Mail } from 'lucide-react';
import { Input } from '../../../../src/components/common/Input';

function Controlled(props) {
  const [value, setValue] = useState('');
  return <Input {...props} value={value} onChange={(e) => setValue(e.target.value)} />;
}

describe('Input', () => {
  it('пов’язує label з полем через id, згенерований з label', () => {
    cy.mount(<Controlled label="Pilot Callsign" />);
    cy.get('label').should('have.attr', 'for', 'pilot-callsign');
    cy.get('#pilot-callsign').type('ApexPredator_UA').should('have.value', 'ApexPredator_UA');
  });

  it('показує іконку та текст помилки', () => {
    cy.mount(<Input id="email" label="Email" icon={Mail} error="Email is required" />);
    cy.get('#email')
      .should('have.attr', 'class')
      .and('match', /hasIcon/)
      .and('match', /inputError/);
    cy.get('svg').should('have.length', 1);
    cy.contains('Email is required').should('be.visible');
  });

  it('працює без label: без підпису й без id', () => {
    cy.mount(<Input placeholder="3:47.905" type="text" />);
    cy.get('label').should('not.exist');
    cy.get('input').should('not.have.attr', 'id');
    cy.get('input').should('have.attr', 'placeholder', '3:47.905');
  });
});
