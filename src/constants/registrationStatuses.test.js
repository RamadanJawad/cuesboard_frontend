import test from 'node:test';
import assert from 'node:assert/strict';
import { registrationActions, registrationStatusValues } from './registrationStatuses.js';

test('registration states match the six backend values', () => {
  assert.deepEqual(registrationStatusValues, [
    'pending', 'payment_link_sent', 'payment_under_review', 'approved', 'rejected', 'payment_rejected',
  ]);
});

test('pending actions follow paid and free registration workflows', () => {
  assert.deepEqual(registrationActions({ status: 'pending', entry_fee_amount: '20.00' }), ['issuePaymentLink', 'reject']);
  assert.deepEqual(registrationActions({ status: 'pending', entry_fee_amount: '0.00' }), ['approve', 'reject']);
});

test('final and review actions follow their registration state', () => {
  assert.deepEqual(registrationActions({ status: 'payment_under_review' }), ['viewProof', 'approve', 'rejectPayment']);
  assert.deepEqual(registrationActions({ status: 'payment_rejected' }), []);
  assert.deepEqual(registrationActions({ status: 'payment_link_sent' }), []);
});

test('backend available_actions controls method-aware organizer and player actions', () => {
  assert.deepEqual(registrationActions({
    status: 'payment_link_sent',
    available_actions: {
      issue_payment_instructions: false,
      change_payment_method: true,
      upload_payment_proof: true,
      approve: false,
      reject: false,
      reject_payment_proof: false,
      confirm_cash_received: false,
    },
  }), ['changePaymentMethod', 'uploadPaymentProof']);
  assert.deepEqual(registrationActions({
    status: 'payment_link_sent',
    payment_method: 'cash',
    available_actions: {
      issue_payment_instructions: false,
      change_payment_method: false,
      upload_payment_proof: false,
      approve: true,
      reject: false,
      reject_payment_proof: false,
      confirm_cash_received: false,
    },
  }), ['approve']);
});
