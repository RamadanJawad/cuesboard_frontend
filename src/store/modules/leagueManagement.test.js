import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLeagueFixturesAction } from '../../utils/leagueFixtures.js';

test('fixture generation prevents duplicate submissions and refreshes lifecycle state from the Organizer API', async () => {
  let finishRequest;
  let calls = 0;
  const generate = (_id, scheduleMatches) => {
    calls += 1;
    assert.equal(scheduleMatches, false);
    return new Promise((resolve) => { finishRequest = resolve; });
  };

  const state = {
    saving: false,
    byId: { '11': { processStatus: 'waiting_registration', fixtures: [] } },
  };
  const refreshes = [];
  const commit = (type, payload) => {
    if (type === 'SET_SAVING') state.saving = payload;
    if (type === 'SET_DATA') state.byId[payload.id] = payload.data;
  };
  const dispatch = async (type, payload) => {
    refreshes.push({ type, payload });
    return { processStatus: 'in_progress', isMatchGenerated: true };
  };

  const generation = generateLeagueFixturesAction(
    { state, commit, dispatch, generate },
    { id: '11', scheduleMatches: false },
  );
  assert.equal(state.saving, true);
  assert.equal(calls, 1);
  assert.equal(await generateLeagueFixturesAction(
    { state, commit, dispatch, generate },
    { id: '11', scheduleMatches: false },
  ), null);
  assert.equal(calls, 1, 'a second request must not be sent while generation is active');

  finishRequest({
    matches: [{ id: 8 }],
    fixtures: [{ id: '8' }],
    fixtureIntegrity: { valid: true },
  });
  const result = await generation;

  assert.equal(result.matches.length, 1);
  assert.equal(result.detailRefreshed, true);
  assert.equal(state.byId['11'].processStatus, 'waiting_registration', 'the frontend does not simulate the lifecycle');
  assert.equal(state.byId['11'].isMatchGenerated, undefined);
  assert.deepEqual(refreshes, [{ type: 'load', payload: { id: '11', force: true } }]);
  assert.equal(state.saving, false);
});
