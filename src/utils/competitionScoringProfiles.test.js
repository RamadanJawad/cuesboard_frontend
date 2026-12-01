import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultScoringOptions,
  getDisciplineRulesets,
  manualResultCompletionAllowed,
  scoringOptionsForUpdate,
  scoringOptionsMatchProfile,
  serializeScoringOptions,
  supportsSharedScoringProfile,
} from './competitionScoringProfiles.js';

const bankPool = {
  mode: 'rack_based', unit_type: 'rack', result_entry: 'manual_unit_points',
  unit_target: 5, rack_variant: 'short_9_ball',
};

test('scoring defaults and serialization follow profile options, including Bank Pool variants', () => {
  assert.deepEqual(defaultScoringOptions({ result_entry: 'manual_unit_points', unit_target: 8 }), { unitTarget: 8 });
  assert.deepEqual(defaultScoringOptions(bankPool), { rackVariant: 'short_9_ball', unitTarget: 5 });
  assert.deepEqual(serializeScoringOptions(bankPool, { rackVariant: 'full_15_ball', unitTarget: 8 }), {
    unit_target: 8,
    rack_variant: 'full_15_ball',
  });
  assert.equal(scoringOptionsMatchProfile(bankPool, { rackVariant: 'full_15_ball', unitTarget: 8 }), true);
  assert.equal(scoringOptionsMatchProfile(bankPool, { rackVariant: 'full_15_ball', unitTarget: 0 }), false);
});

test('updates omit unchanged defaults, send changed options, and clear obsolete options', () => {
  assert.equal(scoringOptionsForUpdate(bankPool, { rackVariant: 'short_9_ball', unitTarget: 5 }, null), undefined);
  assert.deepEqual(scoringOptionsForUpdate(bankPool, { rackVariant: 'full_15_ball', unitTarget: 8 }, null), {
    unit_target: 8,
    rack_variant: 'full_15_ball',
  });
  assert.equal(scoringOptionsForUpdate({ result_entry: 'manual_unit_winner' }, {}, { unit_target: 8 }), null);
});

test('required rulesets are taken from the API catalog and shared scoring follows profiles', () => {
  const catalog = [{ gameType: 'Pool', name: '7-Ball', ruleset: 'CueStandings 7-Ball Manual Result v1' }];
  assert.deepEqual(getDisciplineRulesets(catalog, 'Pool', '7-Ball'), ['CueStandings 7-Ball Manual Result v1']);
  assert.deepEqual(getDisciplineRulesets(catalog, 'Pool', '9-Ball'), ['World Pool Rules', 'International Rules', 'Custom Rules']);
  assert.equal(supportsSharedScoringProfile({ mode: 'rack_based', result_entry: 'manual_unit_winner' }), true);
  assert.equal(supportsSharedScoringProfile({ mode: 'point_based', result_entry: 'manual_match_points' }), false);
  assert.equal(supportsSharedScoringProfile({ mode: 'rack_based', result_entry: 'manual_unit_points' }), false);
  assert.equal(supportsSharedScoringProfile({ mode: 'timed_frame', result_entry: 'manual_frame_points_or_winner' }), false);
});

test('representative valid and invalid result scenarios cover all 13 disciplines', async (t) => {
  const rackWinner = { mode: 'rack_based', unit_type: 'rack', result_entry: 'manual_unit_winner' };
  const manualFrame = { mode: 'frame_based', unit_type: 'frame', result_entry: 'manual_frame_points_or_winner' };
  const shootOut = { ...manualFrame, mode: 'timed_frame', tie_break: 'blue_ball_shootout' };
  const scenarios = [
    { name: '8-Ball', profile: rackWinner, scores: null, winnerIndex: 0 },
    { name: '9-Ball', profile: rackWinner, scores: null, winnerIndex: 1 },
    { name: '10-Ball', profile: rackWinner, scores: null, winnerIndex: 0 },
    { name: '7-Ball', profile: rackWinner, scores: null, winnerIndex: 1 },
    { name: 'Straight Pool (14.1 Continuous)', profile: { mode: 'point_based', unit_type: 'game', result_entry: 'manual_match_points', default_target: 100 }, scores: [100, 99], winnerIndex: 0, options: { winningTarget: 100 }, invalidScores: [99, 98] },
    { name: 'One Pocket', profile: { mode: 'rack_based', unit_type: 'rack', result_entry: 'manual_unit_points', unit_target: 8 }, scores: [8, 7], winnerIndex: 0, options: { unitTarget: 8 }, invalidScores: [7, 6] },
    { name: 'Bank Pool (short rack)', profile: bankPool, scores: [5, 4], winnerIndex: 0, options: { unitTarget: 5 }, invalidScores: [4, 3] },
    { name: 'Bank Pool (full rack)', profile: { ...bankPool, rack_variant: 'full_15_ball' }, scores: [8, 7], winnerIndex: 0, options: { unitTarget: 8 }, invalidScores: [7, 6] },
    { name: 'Blackball', profile: rackWinner, scores: null, winnerIndex: 0 },
    { name: 'Chinese 8-Ball (Heyball)', profile: rackWinner, scores: null, winnerIndex: 1 },
    { name: '15-Red Snooker', profile: { ...manualFrame, red_count: 15 }, scores: [60, 55], winnerIndex: 0, invalidScores: [55, 60] },
    { name: '6-Red Snooker', profile: { ...manualFrame, red_count: 6 }, scores: [36, 42], winnerIndex: 1, invalidScores: [42, 36] },
    { name: '10-Red Snooker', profile: { ...manualFrame, red_count: 10 }, scores: [63, 57], winnerIndex: 0, invalidScores: [57, 63] },
    { name: 'Shoot-Out Snooker', profile: shootOut, scores: [40, 40], winnerIndex: 1, options: { tieBreakSelected: 'blue_ball_shootout' }, invalidScores: [40, 40], invalidOptions: { tieBreakSelected: 'other' } },
  ];

  for (const scenario of scenarios) {
    await t.test(scenario.name, () => {
      assert.equal(manualResultCompletionAllowed(scenario.profile, scenario.scores, scenario.winnerIndex, scenario.options), true, 'accepts its representative completed result');
      if (scenario.invalidScores || scenario.invalidOptions) {
        assert.equal(manualResultCompletionAllowed(scenario.profile, scenario.invalidScores ?? scenario.scores, scenario.winnerIndex, scenario.invalidOptions ?? scenario.options), false, 'rejects an invalid score, target, or tie-break');
      }
      assert.equal(manualResultCompletionAllowed(scenario.profile, scenario.scores, -1, scenario.options), false, 'rejects a winner outside the two participants');
    });
  }
});
