export const upgradeRoutes = [
  {
    path: '/upgrade',
    name: 'upgrade',
    component: () => import('../../views/UpgradeView.vue'),
    meta: { title: 'Upgrade — Cuesboard', requiresAuth: true },
  },
];
