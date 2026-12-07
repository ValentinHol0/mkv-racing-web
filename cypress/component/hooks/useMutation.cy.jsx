import React from 'react';
import { useMutation } from '../../../src/hooks/useMutation';

function Probe({ url, method, onSuccess, onError }) {
  const m = useMutation(url, { method, onSuccess, onError });
  return (
    <div>
      <span data-testid="state">
        {m.loading ? 'loading' : m.error ? `error:${m.error.code}` : m.data ? 'done' : 'idle'}
      </span>
      <button onClick={() => m.mutate({ carId: 'audi-r8' }).catch(() => {})}>run</button>
      <button onClick={m.reset}>reset</button>
    </div>
  );
}

describe('useMutation', () => {
  it('POST з тілом, стан loading → done, колбек onSuccess, reset', () => {
    cy.intercept('POST', '/api/v1/garage/select', (req) =>
      req.reply({ delay: 200, body: { ok: 1 } })
    ).as('select');
    const onSuccess = cy.spy().as('success');
    cy.mount(<Probe url="/garage/select" onSuccess={onSuccess} />);
    cy.contains('button', 'run').click();
    cy.get('[data-testid="state"]').should('have.text', 'loading');
    cy.wait('@select').its('request.body').should('deep.equal', { carId: 'audi-r8' });
    cy.get('[data-testid="state"]').should('have.text', 'done');
    cy.get('@success').should('have.been.calledWith', { ok: 1 }, { carId: 'audi-r8' });
    cy.contains('button', 'reset').click();
    cy.get('[data-testid="state"]').should('have.text', 'idle');
  });

  it('адреса з функції, інший HTTP-метод і помилка з onError', () => {
    cy.intercept('PUT', '/api/v1/cars/audi-r8/verify', {
      statusCode: 404,
      body: { code: 'CAR_NOT_FOUND', message: 'Car not found' },
    }).as('put');
    const onError = cy.spy().as('error');
    cy.mount(<Probe url={({ carId }) => `/cars/${carId}/verify`} method="put" onError={onError} />);
    cy.contains('button', 'run').click();
    cy.wait('@put');
    cy.get('[data-testid="state"]').should('have.text', 'error:CAR_NOT_FOUND');
    cy.get('@error').should('have.been.calledWithMatch', { status: 404, code: 'CAR_NOT_FOUND' });
  });
});
