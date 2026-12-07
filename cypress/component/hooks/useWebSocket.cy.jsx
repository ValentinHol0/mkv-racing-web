import React from 'react';
import { useWebSocket } from '../../../src/hooks/useWebSocket';

function Probe() {
  const { status, logs, sendMessage } = useWebSocket();
  return (
    <div>
      <span data-testid="status">{status}</span>
      <span data-testid="logs">{logs.length}</span>
      <span data-testid="last">{logs.at(-1).message}</span>
      <button onClick={() => sendMessage('/ping')}>send</button>
    </div>
  );
}

describe('useWebSocket (симуляція телеметрії)', () => {
  it('має стартовий журнал і додає повідомлення клієнта', () => {
    cy.mount(<Probe />);
    cy.get('[data-testid="status"]').should('have.text', 'CONNECTED');
    cy.get('[data-testid="logs"]').should('have.text', '4');
    cy.contains('button', 'send').click();
    cy.get('[data-testid="logs"]').should('have.text', '5');
    cy.get('[data-testid="last"]').should('have.text', '/ping');
  });
});
