export const sharedChallengeScoringRoutes = [
  {
    path: '/shared-challenge-scoring/:id',
    name: 'shared-challenge-scoring',
    component: () => import('../../views/SharedChallengeScoringView.vue'),
    meta: { standaloneScoring: true, title: 'Challenge Scoring — CueBoard' },
  },
];
