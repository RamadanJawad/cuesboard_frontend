export const accountRoutes = [
  {
    path: '/account/settings',
    name: 'account-settings',
    component: () => import('../../views/AccountSettingsView.vue'),
    meta: { title: 'Account Settings — CueBoard', requiresAuth: true },
  },
];
