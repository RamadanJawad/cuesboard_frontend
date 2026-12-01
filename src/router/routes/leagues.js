import CreateLeagueView from '../../views/CreateLeagueView.vue';
import JoinLeagueView from '../../views/JoinLeagueView.vue';
import LeagueDetailsView from '../../views/LeagueDetailsView.vue';
import LeaguesView from '../../views/LeaguesView.vue';

export const leagueRoutes = [
  {
    path: '/leagues/create',
    name: 'league-create',
    component: CreateLeagueView,
    meta: { title: 'Create League — CueBoard', requiresAuth: true },
  },
  {
    path: '/leagues/:leagueId/join',
    name: 'league-join',
    component: JoinLeagueView,
    meta: { title: 'Join League — CueBoard', requiresAuth: true },
  },
  {
    path: '/leagues/:leagueId',
    name: 'league-details',
    component: LeagueDetailsView,
    meta: { title: 'League Details — CueBoard' },
  },
  {
    path: '/leagues',
    name: 'leagues',
    component: LeaguesView,
    meta: { title: 'Leagues — CueBoard' },
  },
];
