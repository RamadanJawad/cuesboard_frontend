import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLeagueCompetitionForm, buildLeagueUpdatePayload } from './createLeague.service.js';
import { buildTournamentCompetitionForm, buildTournamentUpdatePayload } from './createTournament.service.js';

const bankPoolProfile = {
  mode: 'rack_based', unit_type: 'rack', match_target: 'race_to_or_best_of',
  result_entry: 'manual_unit_points', unit_target: 5, rack_variant: 'short_9_ball',
};
const straightPoolProfile = {
  mode: 'point_based', unit_type: 'game', match_target: 'race_to_points',
  result_entry: 'manual_match_points', default_target: 100,
};

function formEntries(form) {
  return Object.fromEntries(form.entries());
}

test('tournament create sends nested Bank Pool options and point-based race target', () => {
  const bankForm = buildTournamentCompetitionForm({
    gameFormat: {
      gameType: 'Pool', discipline: 'Bank Pool', ruleset: 'World Pool Rules',
      winConditionType: 'race_to', raceTo: 7, scoringProfile: bankPoolProfile,
      scoringOptions: { rackVariant: 'full_15_ball', unitTarget: 8 },
    },
  }, 'published');
  assert.deepEqual(formEntries(bankForm), {
    type: 'tournament', status: 'published', visibility: 'public', game_type: 'Pool', discipline: 'Bank Pool',
    ruleset: 'World Pool Rules', win_condition_type: 'race_to', race_to: '7',
    currency: 'GBP',
    'scoring_options[unit_target]': '8', 'scoring_options[rack_variant]': 'full_15_ball',
  });

  const straightForm = formEntries(buildTournamentCompetitionForm({
    gameFormat: {
      gameType: 'Pool', discipline: 'Straight Pool (14.1 Continuous)', ruleset: 'World Pool Rules',
      winConditionType: 'race_to', raceTo: 120, scoringProfile: straightPoolProfile,
    },
  }, 'draft'));
  assert.equal(straightForm.win_condition_type, 'race_to');
  assert.equal(straightForm.race_to, '120');
  assert.equal(Object.keys(straightForm).some((key) => key.startsWith('scoring_options')), false);
});

test('both create payloads retain backend canonical identifiers for every supported discipline', () => {
  const disciplines = [
    { type: 'Pool', name: '8-Ball (Eight Ball)', ruleset: 'World Pool Rules', profile: { mode: 'rack_based', result_entry: 'manual_unit_winner' } },
    { type: 'Pool', name: '9-Ball', ruleset: 'World Pool Rules', profile: { mode: 'rack_based', result_entry: 'manual_unit_winner' } },
    { type: 'Pool', name: '10-Ball', ruleset: 'World Pool Rules', profile: { mode: 'rack_based', result_entry: 'manual_unit_winner' } },
    { type: 'Pool', name: '7-Ball', ruleset: 'CueStandings 7-Ball Manual Result v1', profile: { mode: 'rack_based', result_entry: 'manual_unit_winner' } },
    { type: 'Pool', name: 'Straight Pool (14.1 Continuous)', ruleset: 'World Pool Rules', profile: straightPoolProfile, raceTo: 100 },
    { type: 'Pool', name: 'One Pocket', ruleset: 'World Pool Rules', profile: { mode: 'rack_based', result_entry: 'manual_unit_points', unit_target: 8 }, options: { unitTarget: 8 } },
    { type: 'Pool', name: 'Bank Pool', ruleset: 'World Pool Rules', profile: bankPoolProfile, options: { rackVariant: 'short_9_ball', unitTarget: 5 } },
    { type: 'Pool', name: 'Blackball', ruleset: 'World Pool Rules', profile: { mode: 'rack_based', result_entry: 'manual_unit_winner' } },
    { type: 'Pool', name: 'Chinese 8-Ball (Heyball)', ruleset: 'WPA Rules of Heyball effective 2025-08-16', profile: { mode: 'rack_based', result_entry: 'manual_unit_winner' } },
    { type: 'Snooker', name: 'Snooker', ruleset: 'World Snooker Rules', profile: { mode: 'frame_based', result_entry: 'manual_frame_points_or_winner', red_count: 15 } },
    { type: 'Snooker', name: '6-Red Snooker', ruleset: 'World Snooker Rules', profile: { mode: 'frame_based', result_entry: 'manual_frame_points_or_winner', red_count: 6 } },
    { type: 'Snooker', name: '10-Red Snooker', ruleset: 'World Snooker Rules', profile: { mode: 'frame_based', result_entry: 'manual_frame_points_or_winner', red_count: 10 } },
    { type: 'Snooker', name: 'Shoot-Out Snooker', ruleset: 'World Snooker Shoot Out Rules', profile: { mode: 'timed_frame', result_entry: 'manual_frame_points_or_winner', tie_break: 'blue_ball_shootout' } },
  ];

  for (const item of disciplines) {
    const tournament = formEntries(buildTournamentCompetitionForm({ gameFormat: {
      gameType: item.type, discipline: item.name, ruleset: item.ruleset, winConditionType: 'race_to',
      raceTo: item.raceTo || 5, scoringProfile: item.profile, scoringOptions: item.options || {},
    } }, 'draft'));
    const league = formEntries(buildLeagueCompetitionForm({ format: {
      gameType: item.type, discipline: item.name, ruleset: item.ruleset, winConditionType: 'race_to',
      raceTo: item.raceTo || 5, scoringProfile: item.profile, scoringOptions: item.options || {},
    } }, 'draft'));
    const quickLeague = formEntries(buildLeagueCompetitionForm({ format: {
      gameType: item.type, discipline: item.name, ruleset: item.ruleset, winConditionType: 'race_to',
      raceTo: item.raceTo || 5, scoringProfile: item.profile, scoringOptions: item.options || {},
    } }, 'draft', { creationMode: 'quick' }));

    for (const payload of [tournament, league, quickLeague]) {
      assert.equal(payload.game_type, item.type, `${item.name} keeps its backend category`);
      assert.equal(payload.discipline, item.name, `${item.name} keeps its backend identifier`);
      assert.equal(payload.ruleset, item.ruleset, `${item.name} submits its configured ruleset`);
      if (item.name === 'One Pocket') assert.equal(payload['scoring_options[unit_target]'], '8');
      if (item.name === 'Bank Pool') assert.equal(payload['scoring_options[rack_variant]'], 'short_9_ball');
      if (!['One Pocket', 'Bank Pool'].includes(item.name)) {
        assert.equal(Object.keys(payload).some((key) => key.startsWith('scoring_options')), false, `${item.name} sends no unsupported options`);
      }
    }
  }
});

test('league create and update preserve the scoring profile request contract', () => {
  const leagueForm = formEntries(buildLeagueCompetitionForm({
    format: {
      gameType: 'Pool', discipline: 'Bank Pool', ruleset: 'World Pool Rules',
      winConditionType: 'race_to', raceTo: 5, scoringProfile: bankPoolProfile,
      scoringOptions: { rackVariant: 'short_9_ball', unitTarget: 5 },
    },
  }, 'published'));
  assert.equal(leagueForm.type, 'league');
  assert.equal(leagueForm.currency, 'GBP');
  assert.equal(leagueForm['scoring_options[unit_target]'], '5');
  assert.equal(leagueForm['scoring_options[rack_variant]'], 'short_9_ball');

  const update = buildLeagueUpdatePayload({
    id: 42,
    additional: { rules: 'Existing league rules.', welcomeMessage: 'Existing welcome.' },
    format: {
      gameType: 'Pool', discipline: 'Bank Pool', originalGameType: 'Pool', originalDiscipline: 'Bank Pool',
      ruleset: 'World Pool Rules', winConditionType: 'race_to', raceTo: 5,
      scoringProfile: bankPoolProfile, scoringOptions: { rackVariant: 'full_15_ball', unitTarget: 8 },
    },
  });
  assert.deepEqual(update.scoring_options, { unit_target: 8, rack_variant: 'full_15_ball' });
  assert.equal('game_type' in update, false);
  assert.equal('discipline' in update, false);
  assert.equal(update.rules, 'Existing league rules.');
  assert.equal(update.welcome_message, 'Existing welcome.');
});

test('Quick League omits advanced API keys without adding a creation mode or changing the endpoint contract', () => {
  const draft = {
    basic: {
      name: 'Autumn League', description: 'A local round robin.', visibility: 'Private', countryId: '1', city: 'Cairo',
      approvalRequired: true, tags: ['Hidden tag'], cover: 'cover.jpg',
    },
    format: {
      gameType: 'Pool', discipline: '9-Ball', ruleset: 'World Pool Rules', format: 'round_robin',
      winConditionType: 'race_to', raceTo: 7, maxPlayers: 8, rounds: 1,
      pointsSystem: 'Win = 3, Draw = 1, Loss = 0', handicap: false, division: 'All Levels',
      breakFormat: 'winner_break', registrationType: 'invite_only', entryFee: '0', prizePool: '50', currency: 'GBP',
    },
    schedule: {
      seasonName: 'Autumn 2026', startDate: '2026-09-01', endDate: '2026-12-01',
      registrationStartDate: '2026-08-01', registrationDeadline: '2026-08-25', timezone: 'Africa/Cairo',
      estimatedMatchValue: 2, estimatedMatchType: 'hour', checkInTime: '18:00', firstMatchTime: '19:00',
      lastMatchTime: '22:00', checkoutTime: '23:00', matchDays: ['Tue'], matchFrequency: 'Weekly', breakWeeks: 1,
    },
    venues: [{ id: 9, primary: true }],
    additional: {
      rules: 'League rules.', welcomeMessage: 'Welcome.', prizeNotes: 'Prize details.',
      playerRequirements: 'Advanced players', streamUrl: 'https://example.com/live', supportContact: 'Call us',
      contactEmail: 'league@example.com', dressType: 'Smart casual', refundPolicy: 'No refunds',
      documents: [], socialLinks: [],
    },
  };

  const quick = formEntries(buildLeagueCompetitionForm(draft, 'published', { creationMode: 'quick' }));
  const normal = formEntries(buildLeagueCompetitionForm(draft, 'published'));
  const excluded = [
    'visibility', 'tags[0]', 'registration_type', 'registration_start_date', 'registration_deadline',
    'start_date', 'end_date', 'timezone', 'estimated_match_value', 'estimated_match_type',
    'check_in_time', 'first_match_time', 'last_match_time', 'checkout_time', 'player_requirements',
    'stream_url', 'support_contact', 'contact_email', 'dress_type', 'refund_policy', 'documents[0]', 'rules', 'welcome_message',
  ];

  assert.equal(quick.type, 'league');
  assert.equal(quick.name, 'Autumn League');
  assert.equal(quick.game_type, 'Pool');
  assert.equal(quick.season_name, 'Autumn 2026');
  assert.equal(quick.match_frequency, 'Weekly');
  assert.equal(quick['match_days[0]'], 'Tue');
  assert.equal(quick.approval_required, '1');
  assert.equal(quick['points_system[win]'], '3');
  assert.equal(quick['venues[0]'], '9');
  assert.equal('rules' in quick, false);
  assert.equal('welcome_message' in quick, false);
  assert.equal(normal.rules, 'League rules.');
  assert.equal(normal.welcome_message, 'Welcome.');
  assert.equal(quick.prize_notes, 'Prize details.');
  assert.equal('creation_mode' in quick, false);
  for (const key of excluded) assert.equal(key in quick, false, `${key} must be omitted in Quick Create`);
  for (const key of ['visibility', 'registration_type', 'start_date', 'timezone', 'contact_email', 'refund_policy', 'rules', 'welcome_message']) {
    assert.equal(key in normal, true, `${key} remains in Normal Create`);
  }
});

test('tournament edit preserves Rules and Welcome Message while handling scoring option changes', () => {
  const draft = {
    id: 19,
    additional: { rules: 'Existing tournament rules.', welcomeMessage: 'Existing welcome.' },
    gameFormat: {
      gameType: 'Pool', discipline: 'Bank Pool', originalGameType: 'Pool', originalDiscipline: 'Bank Pool',
      ruleset: 'World Pool Rules', winConditionType: 'race_to', raceTo: 7,
      scoringProfile: bankPoolProfile, scoringOptions: { rackVariant: 'full_15_ball', unitTarget: 8 },
    },
  };
  assert.deepEqual(buildTournamentUpdatePayload(draft).scoring_options, { unit_target: 8, rack_variant: 'full_15_ball' });
  assert.equal(buildTournamentUpdatePayload(draft).rules, 'Existing tournament rules.');
  assert.equal(buildTournamentUpdatePayload(draft).welcome_message, 'Existing welcome.');
  draft.gameFormat.scoringOptions = { rackVariant: 'short_9_ball', unitTarget: 5 };
  draft.gameFormat.originalScoringOptions = null;
  assert.equal('scoring_options' in buildTournamentUpdatePayload(draft), false);
});
