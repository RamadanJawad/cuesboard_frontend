import JoinTournamentView from '../../views/JoinTournamentView.vue';
import TournamentDetailsView from '../../views/TournamentDetailsView.vue';
import TournamentsView from '../../views/TournamentsView.vue';
import CreateTournamentView from '../../views/CreateTournamentView.vue';
import LiveBracketView from '../../views/LiveBracketView.vue';

export const tournamentRoutes = [
  {
    path: '/bracket/live/:id',
    name: 'live-bracket',
    component: LiveBracketView,
    meta: { title: 'Live Bracket — CueBoard' },
  },
  {
    path: '/tournaments',
    name: 'tournaments',
    component: TournamentsView,
    alias: '/tournaments.html',
    meta: { title: 'Tournaments — CueBoard' },
  },
  {
    path: '/tournaments/create',
    name: 'tournament-create',
    component: CreateTournamentView,
    meta: { title: 'Create Tournament — CueBoard', requiresAuth: true },
  },
  {
    path: '/tournaments/:id/join',
    name: 'tournament-join',
    component: JoinTournamentView,
    meta: { title: 'Join Tournament — CueBoard', requiresAuth: true },
  },
  {
    path: '/tournaments/:id',
    name: 'tournament-detail',
    component: TournamentDetailsView,
    meta: { title: 'Tournament Details — CueBoard' },
  },
  {
    path: '/tournament-details',
    name: 'tournament-details',
    component: TournamentDetailsView,
    alias: '/tournament-details.html',
    meta: { title: 'Cairo Championship — CueBoard' },
  },
];
