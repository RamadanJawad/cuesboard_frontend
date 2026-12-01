import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCompetitionDisciplines } from './competitionDisciplines.service.js';

test('normalizes the current backend catalog without replacing saved discipline identifiers', () => {
  const rows = [
    { id: 1, name: '8-Ball (Eight Ball)', slug: '8-ball-eight-ball', game_type: 'Pool' },
    { id: 2, name: '9-Ball', slug: '9-ball', game_type: 'Pool' },
    { id: 3, name: '10-Ball', slug: '10-ball', game_type: 'Pool' },
    { id: 4, name: 'Blackball', slug: 'blackball', game_type: 'Pool' },
    { id: 5, name: 'Snooker', slug: 'snooker', game_type: 'Snooker' },
  ];

  assert.deepEqual(normalizeCompetitionDisciplines(rows), rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    gameType: row.game_type,
    ruleset: '',
    scoringProfile: null,
  })));
});

test('deduplicates spacing, punctuation, capitalization and known aliases within each game type', () => {
  const result = normalizeCompetitionDisciplines([
    { id: 1, name: '8-Ball (Eight Ball)', game_type: 'Pool' },
    { id: 2, name: '8 ball', game_type: 'pool' },
    { id: 3, name: 'Chinese 8-Ball (Heyball)', game_type: 'Pool' },
    { id: 4, name: 'Heyball', game_type: 'pool' },
    { id: 5, name: 'Six Reds Snooker', game_type: 'Snooker' },
    { id: 6, name: '6-Red Snooker', game_type: 'snooker' },
    { id: 7, name: 'Bank Pool', game_type: 'Pool' },
    { id: 8, name: 'Bank Pool', game_type: 'Snooker' },
    { id: 9, name: '', game_type: 'Pool' },
  ]);

  assert.deepEqual(result.map(({ id, name, gameType }) => ({ id, name, gameType })), [
    { id: 1, name: '8-Ball (Eight Ball)', gameType: 'Pool' },
    { id: 3, name: 'Chinese 8-Ball (Heyball)', gameType: 'Pool' },
    { id: 5, name: 'Six Reds Snooker', gameType: 'Snooker' },
    { id: 7, name: 'Bank Pool', gameType: 'Pool' },
    { id: 8, name: 'Bank Pool', gameType: 'Snooker' },
  ]);
});

test('keeps Blackball distinct from American 8-Ball while deduplicating the Blackball alias', () => {
  const result = normalizeCompetitionDisciplines([
    { id: 1, name: 'Blackball', game_type: 'Pool' },
    { id: 2, name: 'Black Ball', game_type: 'Pool' },
    { id: 3, name: 'American 8-Ball', game_type: 'Pool' },
  ]);

  assert.deepEqual(result.map(({ name }) => name), ['Blackball', 'American 8-Ball']);
});

test('recognizes the 13 requested display names and known aliases as one discipline each', () => {
  const requested = [
    ['8-Ball (Eight Ball)', '8-Ball', 'Pool'],
    ['9-Ball', '9 ball', 'Pool'],
    ['10-Ball', '10 ball', 'Pool'],
    ['7-Ball', '7 ball', 'Pool'],
    ['Straight Pool (14.1 Continuous)', '14.1 Continuous (Straight Pool)', 'Pool'],
    ['One Pocket', 'One-Pocket', 'Pool'],
    ['Bank Pool', 'Bank-Pool', 'Pool'],
    ['Blackball', 'Black Ball', 'Pool'],
    ['Chinese 8-Ball (Heyball)', 'Heyball', 'Pool'],
    ['15-Red Snooker', 'Snooker', 'Snooker'],
    ['6-Red Snooker', 'Six Reds Snooker', 'Snooker'],
    ['10-Red Snooker', 'Ten Reds Snooker', 'Snooker'],
    ['Shoot-Out Snooker', 'Snooker Shootout', 'Snooker'],
  ];
  const rows = requested.flatMap(([canonical, alias, game_type], index) => [
    { id: index + 1, name: canonical, game_type },
    { id: index + 101, name: alias, game_type: game_type.toLowerCase() },
  ]);
  const result = normalizeCompetitionDisciplines(rows);

  assert.equal(result.length, 13);
  assert.deepEqual(result.map(({ name }) => name), requested.map(([name]) => name));
});

test('rejects malformed discipline payloads rather than creating fallback options', () => {
  assert.throws(() => normalizeCompetitionDisciplines(null), /response was invalid/i);
  assert.deepEqual(normalizeCompetitionDisciplines([{ id: 1, name: 'Pool' }, null]), []);
});

test('preserves server rulesets and scoring profiles for all canonical discipline rows', () => {
  const rows = [
    ...[
      ['8-Ball (Eight Ball)', 'Pool', 'rack_based', 'rack', 'manual_unit_winner'],
      ['9-Ball', 'Pool', 'rack_based', 'rack', 'manual_unit_winner'],
      ['10-Ball', 'Pool', 'rack_based', 'rack', 'manual_unit_winner'],
      ['Blackball', 'Pool', 'rack_based', 'rack', 'manual_unit_winner'],
      ['Snooker', 'Snooker', 'frame_based', 'frame', 'manual_frame_points_or_winner'],
      ['7-Ball', 'Pool', 'rack_based', 'rack', 'manual_unit_winner'],
      ['Straight Pool (14.1 Continuous)', 'Pool', 'point_based', 'game', 'manual_match_points'],
      ['One Pocket', 'Pool', 'rack_based', 'rack', 'manual_unit_points'],
      ['Bank Pool', 'Pool', 'rack_based', 'rack', 'manual_unit_points'],
      ['Chinese 8-Ball (Heyball)', 'Pool', 'rack_based', 'rack', 'manual_unit_winner'],
      ['6-Red Snooker', 'Snooker', 'frame_based', 'frame', 'manual_frame_points_or_winner'],
      ['10-Red Snooker', 'Snooker', 'frame_based', 'frame', 'manual_frame_points_or_winner'],
      ['Shoot-Out Snooker', 'Snooker', 'timed_frame', 'frame', 'manual_frame_points_or_winner'],
    ].map(([name, game_type, mode, unit_type, result_entry], index) => ({
      id: index + 1,
      name,
      slug: `discipline-${index + 1}`,
      game_type,
      ...(name === '7-Ball' ? { ruleset: 'CueStandings 7-Ball Manual Result v1' } : {}),
      ...(name === 'Chinese 8-Ball (Heyball)' ? { ruleset: 'WPA Rules of Heyball effective 2025-08-16' } : {}),
      ...(name === 'Shoot-Out Snooker' ? { ruleset: 'World Snooker Shoot Out Rules' } : {}),
      scoring_profile: {
        mode,
        unit_type,
        result_entry,
        ...(name === 'Straight Pool (14.1 Continuous)' ? { default_target: 100 } : {}),
        ...(name === 'One Pocket' ? { unit_target: 8 } : {}),
        ...(name === 'Bank Pool' ? { unit_target: 5, rack_variant: 'short_9_ball' } : {}),
        ...(name === '6-Red Snooker' ? { red_count: 6 } : {}),
        ...(name === '10-Red Snooker' ? { red_count: 10 } : {}),
        ...(name === 'Shoot-Out Snooker' ? { match_duration_seconds: 600, shot_clock_seconds: 15, final_shot_clock_seconds: 10, tie_break: 'blue_ball_shootout', clock_enforcement: 'not_supported' } : {}),
      },
    })),
  ];
  const catalog = normalizeCompetitionDisciplines(rows);
  assert.equal(catalog.length, 13);
  assert.deepEqual(catalog.map((item) => item.id), Array.from({ length: 13 }, (_, index) => index + 1));
  assert.equal(catalog.filter((item) => item.gameType === 'Pool').length, 9);
  assert.equal(catalog.filter((item) => item.gameType === 'Snooker').length, 4);
  assert.equal(catalog[4].name, 'Snooker', 'the saved canonical name for legacy ID 5 stays unchanged');
  assert.equal(catalog.find((item) => item.name === 'Straight Pool (14.1 Continuous)').scoringProfile.mode, 'point_based');
  assert.equal(catalog.find((item) => item.name === 'One Pocket').scoringProfile.unit_target, 8);
  assert.equal(catalog.find((item) => item.name === 'Bank Pool').scoringProfile.rack_variant, 'short_9_ball');
  assert.equal(catalog.find((item) => item.name === '6-Red Snooker').scoringProfile.red_count, 6);
  assert.equal(catalog.find((item) => item.name === '7-Ball').ruleset, 'CueStandings 7-Ball Manual Result v1');
  assert.equal(catalog.find((item) => item.name === 'Chinese 8-Ball (Heyball)').ruleset, 'WPA Rules of Heyball effective 2025-08-16');
  assert.equal(catalog.find((item) => item.name === 'Shoot-Out Snooker').scoringProfile.mode, 'timed_frame');
  assert.equal(catalog.find((item) => item.name === 'Shoot-Out Snooker').scoringProfile.tie_break, 'blue_ball_shootout');
});
