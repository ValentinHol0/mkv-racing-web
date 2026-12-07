import React, { useState } from 'react';
import { useFetch } from '../../../src/hooks/useFetch';

function Probe({ initialUrl, params, pollInterval }) {
  const [url, setUrl] = useState(initialUrl);
  const { data, error, loading, refetch } = useFetch(url, {
    params,
    pollInterval,
    initialData: [],
  });
  return (
    <div>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="count">{data.length}</span>
      <span data-testid="error">{error?.code ?? ''}</span>
      <button onClick={() => refetch()}>refetch</button>
      <button onClick={() => setUrl('/cars')}>switch</button>
    </div>
  );
}

describe('useFetch', () => {
  it('url = null — запит не виконується', () => {
    cy.mount(<Probe initialUrl={null} />);
    cy.get('[data-testid="loading"]').should('have.text', 'false');
    cy.get('[data-testid="count"]').should('have.text', '0');
  });

  it('завантажує дані, передає параметри і повторює запит через refetch', () => {
    cy.intercept({ method: 'GET', pathname: '/api/v1/logs' }, (req) =>
      req.reply({ delay: 150, body: [{ id: 1 }, { id: 2 }] })
    ).as('logs');
    cy.mount(<Probe initialUrl="/logs" params={{ level: 'WARN' }} />);
    cy.get('[data-testid="loading"]').should('have.text', 'true');
    cy.wait('@logs').its('request.query.level').should('eq', 'WARN');
    cy.get('[data-testid="count"]').should('have.text', '2');
    cy.get('[data-testid="loading"]').should('have.text', 'false');
    cy.contains('button', 'refetch').click();
    cy.wait('@logs');
  });

  it('скасовує застарілий запит при зміні адреси (AbortController)', () => {
    cy.intercept({ method: 'GET', pathname: '/api/v1/servers' }, (req) =>
      req.reply({ delay: 1000, body: [1, 2, 3, 4, 5] })
    );
    cy.intercept({ method: 'GET', pathname: '/api/v1/cars' }, [1]).as('cars');
    cy.mount(<Probe initialUrl="/servers" />);
    cy.contains('button', 'switch').click();
    cy.wait('@cars');
    cy.get('[data-testid="count"]').should('have.text', '1');
    cy.wait(1100);
    // Відповідь на скасований запит не перезаписала нові дані
    cy.get('[data-testid="count"]').should('have.text', '1');
    cy.get('[data-testid="error"]').should('have.text', '');
  });

  it('polling і нормалізована помилка', () => {
    cy.clock();
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/leaderboard/x' },
      { statusCode: 404, body: { code: 'SERVER_NOT_FOUND', message: 'not found' } }
    ).as('board');
    cy.mount(<Probe initialUrl="/leaderboard/x" pollInterval={1000} />);
    cy.wait('@board');
    cy.get('[data-testid="error"]').should('have.text', 'SERVER_NOT_FOUND');
    cy.tick(1000);
    cy.wait('@board');
  });
});
