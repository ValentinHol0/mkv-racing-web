import React from 'react';
import { Footer } from '../../../../src/components/layout/Footer';

describe('Footer', () => {
  it('показує мережеві параметри сервера та підпис проєкту', () => {
    cy.mount(<Footer />);
    cy.get('footer').within(() => {
      cy.contains('40 Hz (25ms)');
      cy.contains('300m');
      cy.contains('acmanager://');
      cy.contains('UzhNU FIT IPZ-2 (2026)');
    });
  });
});
