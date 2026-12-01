import test from 'node:test';
import assert from 'node:assert/strict';
import { organizerRoutes } from '../router/routes/organizer.js';
import { organizerCompetitionTabs } from './organizerCompetitionRoutes.js';

function routeNames(routes) {
  return routes.flatMap((route) => [route.name, ...routeNames(route.children || [])].filter(Boolean));
}

test('League management tabs stay on League routes', () => {
  const names = routeNames(organizerRoutes);
  const tabs = organizerCompetitionTabs('league');
  assert.deepEqual(tabs.map((tab) => tab.key), ['overview', 'players', 'matches', 'standings', 'venues']);
  for (const tab of tabs) {
    assert.match(tab.route, /^organizer-league(?:-|$)/);
    assert.ok(names.includes(tab.route), `${tab.route} must resolve in Vue Router`);
    assert.doesNotMatch(tab.route, /tournament/);
  }
});

test('Tournament management navigation remains on existing Tournament routes', () => {
  const names = routeNames(organizerRoutes);
  const tabs = organizerCompetitionTabs('tournament');
  assert.deepEqual(tabs.map((tab) => tab.key), ['overview', 'players', 'matches', 'seeding']);
  for (const tab of tabs) {
    assert.match(tab.route, /^organizer-tournament(?:-|$)/);
    assert.ok(names.includes(tab.route), `${tab.route} must resolve in Vue Router`);
  }
});

test('invite-only Tournament and League navigation exposes their own invitation routes', () => {
  assert.ok(organizerCompetitionTabs('tournament', 'invite_only').some((tab) => tab.key === 'invitations' && tab.route === 'organizer-tournament-invitations'));
  assert.ok(organizerCompetitionTabs('league', 'invite_only').some((tab) => tab.key === 'invitations' && tab.route === 'organizer-league-invitations'));
  assert.ok(!organizerCompetitionTabs('tournament', 'open').some((tab) => tab.key === 'invitations'));
  assert.ok(!organizerCompetitionTabs('league', 'open').some((tab) => tab.key === 'invitations'));
});

test('League player route identifies League context for shared registration view', () => {
  const leaguePlayers = organizerRoutes.flatMap((route) => route.children || []).find((route) => route.name === 'organizer-league-players');
  assert.equal(leaguePlayers.path, 'leagues/:id/players');
  assert.equal(leaguePlayers.meta.competitionType, 'league');
  assert.equal(leaguePlayers.meta.leagueTab, 'players');
  assert.equal(leaguePlayers.meta.registrationScope, 'competition');
});
