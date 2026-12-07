import React from 'react';
import { Modal } from '../../../../src/components/common/Modal';

describe('Modal', () => {
  it('закрите вікно нічого не рендерить', () => {
    cy.mount(
      <Modal isOpen={false} onClose={() => {}} title="Hidden">
        Body
      </Modal>
    );
    cy.get('[role="dialog"]').should('not.exist');
  });

  it('рендериться в #modal-root і блокує прокручування сторінки', () => {
    cy.mount(
      <Modal isOpen onClose={() => {}} title="MKV RACING">
        <p>Modal body</p>
      </Modal>
    );
    cy.get('#modal-root [role="dialog"]').should('have.attr', 'aria-modal', 'true');
    cy.contains('h3', 'MKV RACING');
    cy.contains('Modal body');
    cy.document().its('body.style.overflow').should('eq', 'hidden');
  });

  it('закривається кнопкою, кліком по фону та клавішею Escape', () => {
    const onClose = cy.spy().as('close');
    cy.mount(
      <Modal isOpen onClose={onClose} title="Close me">
        Body
      </Modal>
    );
    cy.get('[aria-label="Close modal"]').click();
    cy.get('[data-testid="modal-backdrop"]').click({ force: true });
    cy.get('body').type('{esc}');
    cy.get('@close').should('have.callCount', 3);
  });

  it('без #modal-root рендериться в body', () => {
    cy.document().then((doc) => doc.getElementById('modal-root').remove());
    cy.mount(
      <Modal isOpen onClose={() => {}} title="Fallback">
        Body
      </Modal>
    );
    cy.get('body > [role="dialog"]').should('exist');
  });
});
