import React, { useState } from 'react';
import { useAuth, useAuthBootstrap } from '../../../src/hooks/useAuth';
import { useAppStore } from '../../../src/store/useAppStore';

function Probe() {
  useAuthBootstrap();
  const auth = useAuth();
  const [result, setResult] = useState('');
  const run = (fn) =>
    fn()
      .then(() => setResult('ok'))
      .catch((e) => setResult(`${e.code}:${JSON.stringify(e.fields)}`));
  return (
    <div>
      <span data-testid="status">{auth.status}</span>
      <span data-testid="user">{auth.user?.callsign ?? 'guest'}</span>
      <span data-testid="result">{result}</span>
      <button
        onClick={() =>
          run(() => auth.register({ email: 'a@b.c', callsign: 'Rookie_1', password: 'Rookie2026' }))
        }
      >
        register
      </button>
      <button onClick={() => run(() => auth.signInWithSteam('76561198000000001'))}>steam</button>
      <button onClick={() => setResult(String(auth.requireAuth()))}>require</button>
    </div>
  );
}

describe('useAuth / useAuthBootstrap', () => {
  it('без refresh-cookie статус змінюється з checking на guest', () => {
    cy.intercept('POST', '/api/v1/auth/refresh', (req) =>
      req.reply({ delay: 200, statusCode: 401, body: { code: 'REFRESH_INVALID', message: 'x' } })
    ).as('refresh');
    cy.mount(<Probe />);
    cy.get('[data-testid="status"]').should('have.text', 'checking');
    cy.wait('@refresh');
    cy.get('[data-testid="status"]').should('have.text', 'guest');
  });

  it('requireAuth: гість — вікно входу, пілот — дозвіл', () => {
    cy.mockApi();
    cy.mount(<Probe />);
    cy.contains('button', 'require').click();
    cy.get('[data-testid="result"]').should('have.text', 'false');
    cy.wrap(useAppStore).invoke('getState').its('isAuthModalOpen').should('eq', true);
    cy.loginAs();
    cy.contains('button', 'require').click();
    cy.get('[data-testid="result"]').should('have.text', 'true');
  });

  it('реєстрація повертає помилки полів від сервера', () => {
    cy.mockApi();
    cy.intercept('POST', '/api/v1/auth/register', {
      statusCode: 400,
      body: { code: 'VALIDATION', message: 'Check', fields: { callsign: 'taken' } },
    });
    cy.mount(<Probe />);
    cy.contains('button', 'register').click();
    cy.get('[data-testid="result"]').should('have.text', 'VALIDATION:{"callsign":"taken"}');
  });

  it('вхід через Steam передає SteamID64 і зберігає пілота', () => {
    cy.mockApi();
    cy.fixture('api/pilot.json').then((user) =>
      cy.intercept('POST', '/api/v1/auth/steam', { accessToken: 't', user }).as('steam')
    );
    cy.mount(<Probe />);
    cy.contains('button', 'steam').click();
    cy.wait('@steam').its('request.body.steamId').should('eq', '76561198000000001');
    cy.get('[data-testid="user"]').should('have.text', 'ApexPredator_UA');
    cy.get('[data-testid="status"]').should('have.text', 'authenticated');
  });

  it('подія mkv:unauthorized завершує сесію', () => {
    cy.mockApi();
    cy.loginAs();
    cy.mount(<Probe />);
    cy.get('[data-testid="user"]').should('have.text', 'ApexPredator_UA');
    cy.window().then((win) => win.dispatchEvent(new win.Event('mkv:unauthorized')));
    cy.get('[data-testid="user"]').should('have.text', 'guest');
  });
});
