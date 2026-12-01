import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCompetitionCreate } from './competitionCreateValidation.js';

const backendCatalog = [
  { id: 1, name: '8-Ball (Eight Ball)', gameType: 'Pool', scoringProfile: { mode: 'rack_based', unit_type: 'rack', result_entry: 'manual_unit_winner' } },
  { id: 2, name: '9-Ball', gameType: 'Pool', scoringProfile: { mode: 'rack_based', unit_type: 'rack', result_entry: 'manual_unit_winner' } },
  { id: 3, name: '10-Ball', gameType: 'Pool', scoringProfile: { mode: 'rack_based', unit_type: 'rack', result_entry: 'manual_unit_winner' } },
  { id: 4, name: 'Blackball', gameType: 'Pool', scoringProfile: { mode: 'rack_based', unit_type: 'rack', result_entry: 'manual_unit_winner' } },
  { id: 5, name: 'Snooker', gameType: 'Snooker', scoringProfile: { mode: 'frame_based', unit_type: 'frame', result_entry: 'manual_frame_points_or_winner' } },
  { id: 6, name: '7-Ball', gameType: 'Pool', ruleset: 'CueStandings 7-Ball Manual Result v1', scoringProfile: { mode: 'rack_based', unit_type: 'rack', result_entry: 'manual_unit_winner', ruleset: 'CueStandings 7-Ball Manual Result v1' } },
  { id: 7, name: 'Straight Pool (14.1 Continuous)', gameType: 'Pool', scoringProfile: { mode: 'point_based', unit_type: 'game', match_target: 'race_to_points', result_entry: 'manual_match_points', default_target: 100 } },
  { id: 8, name: 'One Pocket', gameType: 'Pool', scoringProfile: { mode: 'rack_based', unit_type: 'rack', result_entry: 'manual_unit_points', unit_target: 8 } },
  { id: 9, name: 'Bank Pool', gameType: 'Pool', scoringProfile: { mode: 'rack_based', unit_type: 'rack', result_entry: 'manual_unit_points', unit_target: 5, rack_variant: 'short_9_ball' } },
  { id: 10, name: 'Chinese 8-Ball (Heyball)', gameType: 'Pool', ruleset: 'WPA Rules of Heyball effective 2025-08-16', scoringProfile: { mode: 'rack_based', unit_type: 'rack', result_entry: 'manual_unit_winner', ruleset: 'WPA Rules of Heyball effective 2025-08-16' } },
  { id: 11, name: '6-Red Snooker', gameType: 'Snooker', scoringProfile: { mode: 'frame_based', unit_type: 'frame', result_entry: 'manual_frame_points_or_winner', red_count: 6 } },
  { id: 12, name: '10-Red Snooker', gameType: 'Snooker', scoringProfile: { mode: 'frame_based', unit_type: 'frame', result_entry: 'manual_frame_points_or_winner', red_count: 10 } },
  { id: 13, name: 'Shoot-Out Snooker', gameType: 'Snooker', ruleset: 'World Snooker Shoot Out Rules', scoringProfile: { mode: 'timed_frame', unit_type: 'frame', result_entry: 'manual_frame_points_or_winner', tie_break: 'blue_ball_shootout', clock_enforcement: 'not_supported' } },
];

function essentialTournamentDraft() {
  return {
    basic: {
      name: 'Open tournament', organizer: 'CueBoard Club', description: 'A local competition.',
      cover: 'cover.jpg', country: 'Egypt', countryId: '1', city: 'Cairo', visibility: '',
      approvalRequired: false, tags: [],
    },
    gameFormat: {
      gameType: 'Pool', discipline: '9-Ball', ruleset: 'World Pool Rules', format: 'single_elimination',
      winConditionType: 'race_to', raceTo: 7, bestOf: '', maxPlayers: 8, rounds: '', pointsSystem: '',
      handicap: false, division: 'All Levels', breakFormat: 'winner_break', entryFee: '0', prizePool: '0',
      currency: 'GBP', registrationType: '',
    },
    dateVenue: {
      startDate: '', endDate: '', registrationStartDate: '', registrationDeadline: '', timezone: '',
      estimatedMatchValue: '', estimatedMatchType: '', checkInTime: '', firstMatchTime: '', lastMatchTime: '',
      checkoutTime: '', venueIds: ['12'], venueId: '12',
    },
    additional: {
      rules: 'Standard rules apply.', welcomeMessage: 'Welcome.', prizeNotes: 'Prizes announced at the venue.',
      playerRequirements: '', streamUrl: '', supportContact: '', contactEmail: '', dressType: '', refundPolicy: '',
      documents: [], socialLinks: [],
    },
  };
}

function essentialLeagueDraft() {
  return {
    basic: {
      name: 'Community league', organizer: 'CueBoard Club', description: 'A local round-robin league.',
      cover: 'cover.jpg', country: 'Egypt', countryId: '1', city: 'Cairo', visibility: '',
      approvalRequired: true, tags: [],
    },
    format: {
      gameType: 'Pool', discipline: '9-Ball', ruleset: 'World Pool Rules', format: 'round_robin',
      winConditionType: 'race_to', raceTo: 7, bestOf: '', maxPlayers: 8, rounds: 1,
      pointsSystem: 'Win = 3, Draw = 1, Loss = 0', handicap: false, division: 'All Levels',
      breakFormat: 'winner_break', registrationType: '', entryFee: '0', prizePool: '0', currency: 'GBP',
    },
    schedule: {
      seasonName: 'Autumn League', startDate: '', endDate: '', registrationStartDate: '',
      registrationDeadline: '', matchDays: ['Tue'], estimatedMatchValue: '', estimatedMatchType: '',
      checkInTime: '', firstMatchTime: '', lastMatchTime: '', checkoutTime: '', timezone: '',
      matchFrequency: 'Weekly', breakWeeks: 0,
    },
    venues: [{ id: 12, primary: true }],
    additional: {
      prizeNotes: 'Prize details to be confirmed at the venue.', rules: 'Standard league rules apply.',
      welcomeMessage: 'Welcome to the league.', playerRequirements: '', streamUrl: '', supportContact: '',
      contactEmail: '', dressType: '', refundPolicy: '', documents: [], socialLinks: [],
    },
    confirmed: true,
  };
}

test('Quick Create validates essential fields while ignoring excluded values and date comparisons', () => {
  const draft = essentialTournamentDraft();
  draft.basic.tags = Array.from({ length: 31 }, (_, index) => `tag-${index}`);
  draft.gameFormat.registrationType = '';
  draft.dateVenue.startDate = '2026-10-01';
  draft.dateVenue.endDate = '2026-09-01';
  draft.dateVenue.registrationDeadline = '2026-11-01';
  draft.dateVenue.estimatedMatchType = 'hour';
  draft.additional.documents = Array.from({ length: 11 }, () => ({ file: { name: 'notes.pdf', type: 'application/pdf', size: 1 } }));
  draft.additional.rules = '';
  draft.additional.welcomeMessage = '';

  const errors = validateCompetitionCreate(draft, 'tournament', [{ id: 12, active: true }], {
    allowExistingCover: true,
    supportedDisciplines: backendCatalog,
    creationMode: 'quick',
  });

  assert.deepEqual(errors, {});
});

test('Quick Create still validates visible essentials, while Normal Create retains hidden-field requirements', () => {
  const draft = essentialTournamentDraft();
  draft.basic.name = '';
  draft.dateVenue.venueIds = [];
  draft.dateVenue.venueId = '';
  const venues = [{ id: 12, active: true }];
  const quickErrors = validateCompetitionCreate(draft, 'tournament', venues, {
    allowExistingCover: true,
    supportedDisciplines: backendCatalog,
    creationMode: 'quick',
  });
  assert.ok(quickErrors.name);
  assert.ok(quickErrors.venues);
  assert.equal(quickErrors.visibility, undefined);
  assert.equal(quickErrors.registration_type, undefined);
  assert.equal(quickErrors.start_date, undefined);

  const normalDraft = essentialTournamentDraft();
  normalDraft.additional.rules = '';
  normalDraft.additional.welcomeMessage = '';
  const normalErrors = validateCompetitionCreate(normalDraft, 'tournament', venues, {
    allowExistingCover: true,
    supportedDisciplines: backendCatalog,
  });
  assert.ok(normalErrors.visibility);
  assert.ok(normalErrors.registration_type);
  assert.ok(normalErrors.start_date);
  assert.ok(normalErrors.check_in_time);
  assert.ok(normalErrors.refund_policy);
  assert.ok(normalErrors.contact_email);
  assert.ok(normalErrors.rules);
  assert.ok(normalErrors.welcome_message);
});

test('Quick League validates essential League configuration and ignores hidden tournament-equivalent fields', () => {
  const draft = essentialLeagueDraft();
  draft.basic.tags = Array.from({ length: 31 }, (_, index) => `tag-${index}`);
  draft.format.registrationType = '';
  draft.schedule.startDate = '2026-10-01';
  draft.schedule.endDate = '2026-09-01';
  draft.schedule.registrationDeadline = '2026-11-01';
  draft.additional.documents = Array.from({ length: 11 }, () => ({ file: { name: 'notes.pdf', type: 'application/pdf', size: 1 } }));

  const errors = validateCompetitionCreate(draft, 'league', [{ id: 12, active: true }], {
    allowExistingCover: true,
    supportedDisciplines: backendCatalog,
    creationMode: 'quick',
  });

  assert.deepEqual(errors, {});
});

test('Quick League still requires scoring, season cadence, fees, and venues without Rules or Welcome Message', () => {
  const draft = essentialLeagueDraft();
  draft.format.pointsSystem = '';
  draft.schedule.matchDays = [];
  draft.schedule.matchFrequency = '';
  draft.schedule.seasonName = '';
  draft.additional.rules = '';
  draft.additional.welcomeMessage = '';
  draft.venues = [];
  const errors = validateCompetitionCreate(draft, 'league', [], {
    allowExistingCover: true,
    supportedDisciplines: backendCatalog,
    creationMode: 'quick',
  });

  assert.ok(errors.points_system);
  assert.ok(errors.match_days);
  assert.ok(errors.match_frequency);
  assert.ok(errors.season_name);
  assert.equal(errors.rules, undefined);
  assert.equal(errors.welcome_message, undefined);
  assert.ok(errors.venues);
  assert.equal(errors.visibility, undefined);
  assert.equal(errors.registration_type, undefined);
  assert.equal(errors.start_date, undefined);
  assert.equal(errors.timezone, undefined);
});

test('Normal League keeps its required registration, date, timezone, and additional field validation', () => {
  const draft = essentialLeagueDraft();
  draft.additional.rules = '';
  draft.additional.welcomeMessage = '';
  const errors = validateCompetitionCreate(draft, 'league', [{ id: 12, active: true }], {
    allowExistingCover: true,
    supportedDisciplines: backendCatalog,
  });
  assert.ok(errors.visibility);
  assert.ok(errors.registration_type);
  assert.ok(errors.start_date);
  assert.ok(errors.end_date);
  assert.ok(errors.timezone);
  assert.ok(errors.check_in_time);
  assert.ok(errors.rules);
  assert.ok(errors.welcome_message);
  assert.ok(errors.registration_deadline);
  assert.ok(errors.refund_policy);
  assert.ok(errors.contact_email);
});

test('paid Tournament and League creation require supported accepted payment methods while free stays optional', () => {
  const tournament = essentialTournamentDraft();
  tournament.gameFormat.entryFee = '25';
  const tournamentOptions = { allowExistingCover: true, supportedDisciplines: backendCatalog };
  assert.match(validateCompetitionCreate(tournament, 'tournament', [{ id: 12, active: true }], tournamentOptions).accepted_payment_methods, /at least one/i);
  tournament.gameFormat.acceptedPaymentMethods = ['cash', 'bank_transfer'];
  assert.equal(validateCompetitionCreate(tournament, 'tournament', [{ id: 12, active: true }], tournamentOptions).accepted_payment_methods, undefined);

  const league = essentialLeagueDraft();
  league.format.entryFee = '15';
  const leagueOptions = { allowExistingCover: true, supportedDisciplines: backendCatalog };
  assert.match(validateCompetitionCreate(league, 'league', [{ id: 12, active: true }], leagueOptions).accepted_payment_methods, /at least one/i);
  league.format.acceptedPaymentMethods = ['online_payment_link', 'cash', 'bank_transfer'];
  assert.equal(validateCompetitionCreate(league, 'league', [{ id: 12, active: true }], leagueOptions).accepted_payment_methods, undefined);

  tournament.gameFormat.entryFee = '0';
  tournament.gameFormat.acceptedPaymentMethods = [];
  assert.equal(validateCompetitionCreate(tournament, 'tournament', [{ id: 12, active: true }], tournamentOptions).accepted_payment_methods, undefined);
  league.format.entryFee = '0';
  league.format.acceptedPaymentMethods = [];
  assert.equal(validateCompetitionCreate(league, 'league', [{ id: 12, active: true }], leagueOptions).accepted_payment_methods, undefined);
});

for (const type of ['tournament', 'league']) {
  test(`${type} validation uses the backend catalog and accepts canonical new disciplines`, () => {
    const selectionField = type === 'tournament' ? 'gameFormat' : 'format';
    const validateSelection = (gameType, discipline) => validateCompetitionCreate({
      basic: {},
      [selectionField]: { gameType, discipline },
    }, type, [], { supportedDisciplines: backendCatalog });

    assert.equal(validateSelection('Pool', '9-Ball').discipline, undefined);
    assert.equal(validateSelection('Snooker', 'Snooker').discipline, undefined);
    assert.match(validateSelection('Pool', 'Heyball').discipline, /supported/i);
    assert.equal(validateSelection('Pool', '7-Ball').discipline, undefined);
    assert.equal(validateSelection('Pool', 'Straight Pool (14.1 Continuous)').discipline, undefined);
    assert.equal(validateSelection('Snooker', 'Shoot-Out Snooker').discipline, undefined);
  });

  test(`${type} validation enforces backend scoring profiles and exact required rulesets`, () => {
    const field = type === 'tournament' ? 'gameFormat' : 'format';
    const validate = (game) => validateCompetitionCreate({ basic: {}, [field]: game }, type, [], { supportedDisciplines: backendCatalog });
    const get = (name) => backendCatalog.find((item) => item.name === name);

    const straight = get('Straight Pool (14.1 Continuous)');
    assert.equal(validate({ gameType: straight.gameType, discipline: straight.name, ruleset: 'World Pool Rules', winConditionType: 'race_to', raceTo: 100 }).win_condition_type, undefined);
    assert.match(validate({ gameType: straight.gameType, discipline: straight.name, ruleset: 'World Pool Rules', winConditionType: 'best_of', bestOf: 5 }).win_condition_type, /point-based/i);

    const bank = get('Bank Pool');
    const validBank = validate({ gameType: bank.gameType, discipline: bank.name, ruleset: 'World Pool Rules', winConditionType: 'race_to', raceTo: 7, scoringOptions: { rackVariant: 'full_15_ball', unitTarget: 8 } });
    assert.equal(validBank['scoring_options.unit_target'], undefined);
    assert.match(validate({ gameType: bank.gameType, discipline: bank.name, ruleset: 'World Pool Rules', winConditionType: 'race_to', raceTo: 7, scoringOptions: { rackVariant: 'bad', unitTarget: 0 } })['scoring_options.unit_target'], /1 to 1000/);

    const seven = get('7-Ball');
    assert.equal(validate({ gameType: seven.gameType, discipline: seven.name, ruleset: seven.ruleset, winConditionType: 'race_to', raceTo: 5 }).ruleset, undefined);
    assert.match(validate({ gameType: seven.gameType, discipline: seven.name, ruleset: 'World Pool Rules', winConditionType: 'race_to', raceTo: 5 }).ruleset, /selected discipline/i);
    assert.equal(get('Chinese 8-Ball (Heyball)').ruleset, 'WPA Rules of Heyball effective 2025-08-16');
    assert.equal(get('Shoot-Out Snooker').scoringProfile.tie_break, 'blue_ball_shootout');
  });
}
