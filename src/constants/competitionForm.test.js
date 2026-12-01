import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCompetitionDraft, toCompetitionContract } from './competitionForm.js';

test('normalizes tournament legacy tags and approval without duplicate additional fields', () => {
  const normalized = normalizeCompetitionDraft('tournament', {
    basic: { name: 'Open', visibility: 'Public' },
    additional: { tags: ['Regional'], approvalRequired: false, rulesSummary: 'Use WPA rules.' },
    gameFormat: { format: 'single_elimination' },
  });

  assert.deepEqual(normalized.basic.tags, ['Regional']);
  assert.equal(normalized.basic.approvalRequired, false);
  assert.equal(normalized.additional.rules, 'Use WPA rules.');
  assert.equal('tags' in normalized.additional, false);
  assert.equal('approvalRequired' in normalized.additional, false);
  assert.equal('rulesSummary' in normalized.additional, false);
});

test('migrates legacy league rulesSummary into one Rules field while preserving distinct text', () => {
  const normalized = normalizeCompetitionDraft('league', {
    basic: { tags: ['Local'] },
    format: { gameType: 'Pool', rules: 'No jump shots.', rulesSummary: 'League follows WPA rules.' },
    additional: { tags: ['Legacy'], rules: 'Use race-to-7 matches.' },
  });

  assert.deepEqual(normalized.basic.tags, ['Local']);
  assert.equal(normalized.additional.rules, 'Use race-to-7 matches.\n\nLeague follows WPA rules.\n\nNo jump shots.');
  assert.equal('tags' in normalized.additional, false);
  assert.equal('rules' in normalized.format, false);
  assert.equal('rulesSummary' in normalized.format, false);
});

test('emits a single canonical contract field for tags, Rules, approval and registration', () => {
  const contract = toCompetitionContract('league', {
    basic: { name: 'League', tags: ['Open'], approvalRequired: true },
    format: { gameType: 'Pool', registrationType: 'open', format: 'round_robin' },
    schedule: {},
    additional: { rules: 'League rules.' },
  });

  assert.deepEqual(contract.tags, ['Open']);
  assert.equal(contract.rules, 'League rules.');
  assert.equal(contract.approval_required, true);
  assert.equal(contract.registration_type, 'open');
  assert.equal(Object.keys(contract).filter((key) => key === 'rules').length, 1);
});

test('canonical competition contract preserves accepted payment methods for both types', () => {
  const tournament = toCompetitionContract('tournament', {
    basic: {}, gameFormat: { entryFee: '25', acceptedPaymentMethods: ['cash', 'bank_transfer'] }, dateVenue: {}, additional: {},
  });
  const league = toCompetitionContract('league', {
    basic: {}, format: { entryFee: '10', acceptedPaymentMethods: ['online_payment_link', 'cash'] }, schedule: {}, additional: {}, venues: [],
  });
  assert.deepEqual(tournament.accepted_payment_methods, ['cash', 'bank_transfer']);
  assert.deepEqual(league.accepted_payment_methods, ['online_payment_link', 'cash']);
});
