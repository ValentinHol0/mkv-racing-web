// Підготовка компонентних тестів MKV Racing.
import '@cypress/code-coverage/support';
import './commands';
import '../../src/styles/index.css';
import React from 'react';
import { mount } from 'cypress/react18';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useAppStore } from '../../src/store/useAppStore';
import { setAccessToken } from '../../src/services/apiClient';

/** Показує поточну адресу роутера — так тести перевіряють переходи між сторінками. */
function LocationProbe() {
  const location = useLocation();
  return (
    <output data-testid="location" hidden>
      {location.pathname}
    </output>
  );
}

/**
 * cy.mount(<Component />, { route, history, path })
 *  - route — початкова адреса MemoryRouter (за замовчуванням '/');
 *  - history — кілька адрес історії, поточна — остання (для перевірки navigate(-1));
 *  - path — шаблон маршруту, якщо компонент читає параметри через useParams().
 */
Cypress.Commands.add('mount', (component, { route = '/', history, path, ...options } = {}) => {
  const entries = history ?? [route];
  const element = path ? (
    <Routes>
      <Route path={path} element={component} />
      <Route path="*" element={null} />
    </Routes>
  ) : (
    component
  );
  return mount(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      {element}
      <LocationProbe />
    </MemoryRouter>,
    options
  );
});

/** Авторизований пілот (дані — з fixtures/api/pilot.json, знятого зі справжнього API). */
Cypress.Commands.add('loginAs', (overrides = {}) =>
  cy.fixture('api/pilot.json').then((pilot) => {
    const user = { ...pilot, ...overrides };
    setAccessToken('test-access-token');
    useAppStore.getState().login(user);
    return user;
  })
);

const initialState = useAppStore.getState();

beforeEach(() => {
  // Кожен тест починається з чистого стану: гість, без токена
  useAppStore.setState(initialState, true);
  setAccessToken(null);
  // Будь-який запит до API без явної підміни отримує 503 — тест не залежить від сервера
  cy.intercept(
    { pathname: /^\/api\// },
    { statusCode: 503, body: { code: 'UNMOCKED', message: 'API call is not mocked in this test' } }
  );
});
