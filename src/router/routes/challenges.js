export const challengesRoutes = [
  {
    path: '/challenges',
    name: 'challenges',
    component: () => import('../../views/ChallengesView.vue'),
    meta: { title: 'Challenges — CueBoard' },
  },
  {
    path: '/challenges/:id/manage',
    name: 'challenge-manage',
    component: () => import('../../views/ManageChallengeView.vue'),
    meta: { requiresAuth: true, title: 'Challenge Scoring — CueBoard', scoringScope: 'challenge' },
  },
  {
    path: '/challenges/:id',
    name: 'challenge-details',
    component: () => import('../../views/ChallengeDetailsView.vue'),
    meta: { title: 'Challenge — CueBoard' },
  },
];
