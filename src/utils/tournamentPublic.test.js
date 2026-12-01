import test from 'node:test';
import assert from 'node:assert/strict';
import { groupMatchRounds, groupSchedule, filterSchedule, filterPlayers, matchWinner, hasRecordedScore, validRank, terminalWinners, roundKey, publicMatchLocation } from './tournamentPublic.js';
const match = (overrides = {}) => ({ id: 1, matchNumber: 1, bracketSide: 'winners', round_number: 1, round_type: 'quarter_final', scheduledAt: null, status: 'completed', resultType: 'winner_only', score1: 0, score2: 0, player1: { id: 7, name: 'Player A' }, player2: { id: 8, name: 'Player B' }, winnerId: 7, ...overrides });
test('winner-only administrative zeroes never become a recorded score', () => {
 const row = match(); assert.equal(hasRecordedScore(row), false); assert.equal(matchWinner(row).name, 'Player A');
 assert.equal(hasRecordedScore(match({ resultType: 'recorded_units', score1: 2 })), true);
 assert.equal(hasRecordedScore(match({ resultType: 'recorded_units', score1: null })), false);
 assert.equal(matchWinner(match({ winnerId: 99 })), null);
});
test('round groups preserve side, number and type even when labels repeat', () => {
 const sections = groupMatchRounds([match({ bracketSide: 'losers', round_number: 3, round_type: 'semi_final', matchNumber: 10 }), match({ bracketSide: 'losers', round_number: 2, round_type: 'semi_final', matchNumber: 8 }), match(), match({ round_number: 2, round_type: 'semi_final', matchNumber: 5 })]);
 assert.deepEqual(sections.map((section) => section.side), ['winners', 'losers']);
 assert.deepEqual(sections[1].rounds.map((round) => round.number), [2, 3]);
 assert.deepEqual(sections[1].rounds.map((round) => round.matches[0].matchNumber), [8, 10]);
});
test('completed unscheduled matches belong to both filters but never upcoming', () => {
 const rows = [match(), match({ id: 2, scheduledAt: '2026-11-15T10:00:00Z' }), match({ id: 3, status: 'ready', scheduledAt: '2026-11-16T10:00:00Z' }), match({ id: 4, status: 'in_progress', scheduledAt: '2026-11-15T10:00:00Z' })];
 assert.deepEqual(filterSchedule(rows, 'completed').map((row) => row.id), [1, 2]);
 assert.deepEqual(filterSchedule(rows, 'unscheduled').map((row) => row.id), [1]);
 assert.deepEqual(filterSchedule(rows, 'upcoming').map((row) => row.id), [3]);
 assert.equal(filterSchedule(rows, 'all').length, 4);
});
test('round and status filters compose without merging different bracket rounds', () => {
 const rows = [match(), match({ bracketSide: 'losers' })];
 assert.equal(filterSchedule(rows, 'completed', roundKey(rows[0])).length, 1);
 assert.equal(filterSchedule(rows, 'upcoming', roundKey(rows[0])).length, 0);
});
test('timeline groups by real timestamp in the competition timezone and keeps nulls separate', () => {
 const groups = groupSchedule([match(), match({ id: 2, scheduledAt: '2026-11-15T23:30:00Z' }), match({ id: 3, scheduledAt: '2026-11-16T01:00:00Z' })], 'Africa/Cairo');
 assert.equal(groups.length, 2); assert.equal(groups[0].matches.length, 2);
 assert.equal(groups[0].key, '2026-11-16'); assert.equal(groups[1].key, 'unscheduled'); assert.equal(groups[1].date, null);
});
test('schedule orders dates then match numbers, without mutating API records', () => {
 const rows = [match({ matchNumber: 9 }), match({ matchNumber: 2 }), match({ scheduledAt: '2026-11-15T10:00:00Z' })];
 const before = structuredClone(rows); const groups = groupSchedule(rows, 'UTC');
 assert.deepEqual(groups[1].matches.map((row) => row.matchNumber), [2, 9]); assert.deepEqual(rows, before);
});
test('invalid timestamps stay unscheduled and invalid timezone has a stable UTC fallback', () => {
 assert.equal(groupSchedule([match({ scheduledAt: 'bad' })], 'invalid')[0].key, 'unscheduled');
 assert.equal(groupSchedule([match({ scheduledAt: '2026-11-15T10:00:00Z' })], 'invalid')[0].key, '2026-11-15');
});
test('roster search and country filter operate over all supplied pages', () => {
 const players = Array.from({ length: 65 }, (_, index) => ({ id: index, name: `Player ${index}`, city: index === 64 ? 'Giza' : 'Cairo', country: index === 64 ? 'Egypt' : 'Jordan' }));
 assert.equal(filterPlayers(players, '  PLAYER 64 ', 'Egypt')[0].id, 64);
 assert.equal(filterPlayers(players, 'giza').length, 1); assert.equal(filterPlayers(players, '', 'Jordan').length, 64);
 assert.equal(filterPlayers(players, 'Player 64', 'Jordan').length, 0);
});
test('ranks require a positive integer and are never derived from roster position', () => {
 for (const value of [null, undefined, '', 0, -1, 1.5, 'unknown', true, false, [1]]) assert.equal(validRank(value), null);
 assert.equal(validRank('42'), 42);
});
test('terminal winners use explicit terminal destinations and actual winner ids', () => {
 const rows = [match({ winner_next_match_number: 2 }), match({ round_number: 3, winner_next_match_number: null }), match({ bracketSide: 'losers', round_number: 5, winner_next_match_number: null, winnerId: 8 })];
 assert.deepEqual(terminalWinners(rows), [{ side: 'winners', name: 'Player A' }, { side: 'losers', name: 'Player B' }]);
 assert.deepEqual(terminalWinners([match({ winner_next_match_number: undefined })]), []);
});

test('public match navigation preserves the tournament tab and history URL context', () => {
 const route = { name: 'tournament-detail', params: { id: '14' }, query: { tab: 'schedule', source: 'public' } };
 const location = publicMatchLocation(route, 42);
 assert.deepEqual(location, { name: 'tournament-detail', params: { id: '14' }, query: { tab: 'schedule', source: 'public', match: '42' } });
 assert.deepEqual(publicMatchLocation({ ...route, query: location.query }, null), route);
 assert.equal(route.query.match, undefined);
});
