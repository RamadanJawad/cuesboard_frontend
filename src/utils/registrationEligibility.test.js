import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canRequestCompetitionRegistration,
  registrationEligibilityKey,
} from './registrationEligibility.js';

test('open registration keeps its baseline behavior without viewer eligibility', () => {
  assert.equal(canRequestCompetitionRegistration({ registrationType: 'open', baselineEligible: true }), true);
  assert.equal(canRequestCompetitionRegistration({ registrationType: 'open', baselineEligible: false }), false);
});

test('viewer eligibility controls duplicate and invite-only registration actions', () => {
  assert.equal(canRequestCompetitionRegistration({
    registrationType: 'invite_only',
    eligibility: { can_request: true },
  }), true);
  assert.equal(canRequestCompetitionRegistration({
    registrationType: 'invite_only',
    eligibility: { can_request: false },
  }), false);
  assert.equal(canRequestCompetitionRegistration({
    registrationType: 'open',
    eligibility: { can_request: false },
    eligibilityProvided: true,
  }), false);
});

test('backend availability reasons map to localized domain keys', () => {
  assert.equal(registrationEligibilityKey('The registration deadline has passed.'), 'registrationDeadlinePassed');
  assert.equal(registrationEligibilityKey('This competition has reached its player capacity.'), 'capacityReached');
  assert.equal(registrationEligibilityKey('An invitation is required to register for this competition.'), 'invitationRequired');
  assert.equal(registrationEligibilityKey('Unrecognized availability reason'), '');
});
