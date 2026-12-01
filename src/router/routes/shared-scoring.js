export const sharedScoringRoutes = [
  {
    path: '/shared-scoring',
    name: 'shared-scoring',
    component: () => import('../../views/SharedMatchScoringView.vue'),
    meta: { standaloneScoring: true, title: 'Match Scoring — CueBoard' },
  },
];
