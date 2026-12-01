import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTournamentCompetitionForm, buildTournamentUpdatePayload } from './createTournament.service.js';

function draftWithExcludedValues() {
  return {
    basic: {
      name: 'Open tournament', description: 'A local competition.', visibility: 'Visible to everyone', countryId: '1',
      city: 'Cairo', approvalRequired: false, tags: ['pool'], coverFile: null,
    },
    gameFormat: {
      gameType: 'Pool', discipline: '9-Ball', ruleset: 'World Pool Rules', format: 'single_elimination',
      winConditionType: 'race_to', raceTo: 7, maxPlayers: 8, registrationType: 'open', approvalRequired: false,
      handicap: false, division: 'All Levels', breakFormat: 'winner_break', entryFee: '0', prizePool: '0', currency: 'GBP',
    },
    dateVenue: {
      startDate: '2026-11-01', endDate: '2026-11-02', registrationStartDate: '2026-10-01', registrationDeadline: '2026-10-31',
      timezone: 'Africa/Cairo', estimatedMatchValue: '2', estimatedMatchType: 'hour', checkInTime: '09:00',
      firstMatchTime: '10:00', lastMatchTime: '19:00', checkoutTime: '20:00', venueId: '12', venueIds: ['12'],
    },
    additional: {
      playerRequirements: 'Experienced players.', streamUrl: 'https://example.com/stream', supportContact: 'Club desk',
      contactEmail: 'club@example.com', dressType: 'Smart casual', refundPolicy: 'No refunds.', rules: 'Rules.',
      welcomeMessage: 'Welcome.', prizeNotes: 'Prizes.', documents: [
        { file: new File(['pdf'], 'rules.pdf', { type: 'application/pdf' }) },
      ], socialLinks: [],
    },
  };
}

test('Quick Create omits every excluded payload field and never sends creation mode', () => {
  const form = buildTournamentCompetitionForm(draftWithExcludedValues(), 'published', { creationMode: 'quick' });
  const keys = [...form.keys()];
  const excluded = [
    'visibility', 'tags[0]', 'registration_type', 'registration_start_date', 'registration_deadline',
    'player_requirements', 'start_date', 'end_date', 'timezone', 'estimated_match_value', 'estimated_match_type',
    'check_in_time', 'first_match_time', 'last_match_time', 'checkout_time', 'stream_url', 'support_contact',
    'contact_email', 'dress_type', 'refund_policy', 'documents[0]', 'rules', 'welcome_message', 'creation_mode',
  ];
  for (const key of excluded) assert.equal(keys.includes(key), false, key);
  assert.equal(form.get('name'), 'Open tournament');
  assert.equal(form.get('country_id'), '1');
  assert.equal(form.get('approval_required'), '0');
  assert.equal(form.get('venues[0]'), '12');
  assert.ok(form.get('cover') === null || form.get('cover') === '');
});

test('Normal Create keeps its existing excluded-field serialization and the same competition API contract', () => {
  const form = buildTournamentCompetitionForm(draftWithExcludedValues(), 'published');
  const keys = [...form.keys()];
  for (const key of [
    'visibility', 'tags[0]', 'registration_type', 'registration_start_date', 'registration_deadline',
    'player_requirements', 'start_date', 'end_date', 'timezone', 'estimated_match_value', 'estimated_match_type',
    'check_in_time', 'first_match_time', 'last_match_time', 'checkout_time', 'stream_url', 'support_contact',
    'contact_email', 'dress_type', 'refund_policy', 'documents[0]', 'rules', 'welcome_message',
  ]) assert.equal(keys.includes(key), true, key);
  assert.equal(form.get('rules'), 'Rules.');
  assert.equal(form.get('welcome_message'), 'Welcome.');
  assert.equal(keys.includes('creation_mode'), false);
});

test('switching a draft between Quick and Normal serializes mode-specific fields without mutating text values', () => {
  const draft = draftWithExcludedValues();
  const quick = buildTournamentCompetitionForm(draft, 'published', { creationMode: 'quick' });
  assert.equal(quick.has('rules'), false);
  assert.equal(quick.has('welcome_message'), false);
  assert.equal(draft.additional.rules, 'Rules.');
  assert.equal(draft.additional.welcomeMessage, 'Welcome.');

  const normal = buildTournamentCompetitionForm(draft, 'published', { creationMode: 'normal' });
  assert.equal(normal.get('rules'), 'Rules.');
  assert.equal(normal.get('welcome_message'), 'Welcome.');
});

test('Tournament create and update payloads preserve multiple accepted payment methods', () => {
  const draft = draftWithExcludedValues();
  draft.gameFormat.entryFee = '25';
  draft.gameFormat.acceptedPaymentMethods = ['cash', 'bank_transfer'];
  const form = buildTournamentCompetitionForm(draft, 'published');
  assert.deepEqual([form.get('accepted_payment_methods[0]'), form.get('accepted_payment_methods[1]')], ['cash', 'bank_transfer']);
  const payload = buildTournamentUpdatePayload(draft);
  assert.deepEqual(payload.accepted_payment_methods, ['cash', 'bank_transfer']);
});

test('free Tournament form omits the optional accepted payment methods field', () => {
  const draft = draftWithExcludedValues();
  draft.gameFormat.entryFee = '0';
  draft.gameFormat.acceptedPaymentMethods = [];
  const form = buildTournamentCompetitionForm(draft, 'published');
  assert.equal(form.has('accepted_payment_methods[0]'), false);
});

test('Tournament create serializes optional Player Profile IDs as indexed multipart fields', () => {
  const form = buildTournamentCompetitionForm(draftWithExcludedValues(), 'published', { playerIds: [12, 25] });
  assert.deepEqual([form.get('player_ids[0]'), form.get('player_ids[1]')], ['12', '25']);
  assert.equal(form.has('player_ids'), false);
  const empty = buildTournamentCompetitionForm(draftWithExcludedValues(), 'published');
  assert.equal([...empty.keys()].some((key) => key.startsWith('player_ids')), false);
  assert.equal(form.get('name'), 'Open tournament');
});

test('Tournament create serializes validated player names as indexed multipart fields', () => {
  const form = buildTournamentCompetitionForm(draftWithExcludedValues(), 'published', { playerNames: ['  أحمد   حسن ', 'Ahmed Hassan', 'Ahmed Hassan'] });
  assert.deepEqual([form.get('player_names[0]'), form.get('player_names[1]'), form.get('player_names[2]')], ['أحمد حسن', 'Ahmed Hassan', 'Ahmed Hassan']);
  assert.equal([...form.keys()].some((key) => key.startsWith('player_ids')), false);
  const empty = buildTournamentCompetitionForm(draftWithExcludedValues(), 'published');
  assert.equal([...empty.keys()].some((key) => key.startsWith('player_names')), false);
});

test('Tournament update includes only nonempty roster deltas', () => {
  const draft = draftWithExcludedValues();
  const payload = buildTournamentUpdatePayload(draft, { playerIdsToAdd: [48, 59], playerIdsToRemove: [25] });
  assert.deepEqual(payload.player_ids_to_add, [48, 59]);
  assert.deepEqual(payload.player_ids_to_remove, [25]);
  const unchanged = buildTournamentUpdatePayload(draft, { playerIdsToAdd: [], playerIdsToRemove: [] });
  assert.equal('player_ids_to_add' in unchanged, false);
  assert.equal('player_ids_to_remove' in unchanged, false);
});

test('Tournament update submits only new names and existing removal IDs', () => {
  const payload = buildTournamentUpdatePayload(draftWithExcludedValues(), {
    playerNamesToAdd: ['Youssef Ali'],
    playerIdsToRemove: [25],
  });
  assert.deepEqual(payload.player_names_to_add, ['Youssef Ali']);
  assert.deepEqual(payload.player_ids_to_remove, [25]);
  assert.equal('player_ids_to_add' in payload, false);
});
