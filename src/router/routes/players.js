import PlayersView from '../../views/PlayersView.vue';

export const playerRoutes = [
  {
    path: '/players',
    name: 'players',
    component: PlayersView,
    meta: { title: 'Players — CueBoard' },
  },
  {
    path: '/profile',
    name: 'player-dashboard',
    component: () => import('../../views/PlayerDashboardView.vue'),
    meta: { title: 'Player Dashboard — CueBoard', requiresAuth: true },
  },
  {
    path: '/profile/edit',
    name: 'player-edit',
    component: () => import('../../views/PlayerEditView.vue'),
    meta: { title: 'Edit Profile — CueBoard', requiresAuth: true },
  },
  {
    path: '/profile/registrations',
    name: 'player-registrations',
    component: () => import('../../views/PlayerRegistrationsView.vue'),
    meta: { title: 'My Registrations — CueBoard', requiresAuth: true },
  },
  {
    path: '/profile/invitations',
    name: 'player-invitations',
    component: () => import('../../views/PlayerInvitationsView.vue'),
    meta: { title: 'Competition Invitations — CueBoard', requiresAuth: true },
  },
  {
    path: '/profile/registrations/:registrationId',
    name: 'player-registration-details',
    component: () => import('../../views/PlayerRegistrationsView.vue'),
    meta: { title: 'Registration Details — CueBoard', requiresAuth: true },
  },
  {
    path: '/players/:id/edit',
    redirect: { name: 'player-edit' },
  },
  {
    path: '/players/:id',
    name: 'player-details',
    component: () => import('../../views/PlayerProfileView.vue'),
    meta: { title: 'Player Details — CueBoard' },
  },
];
