export const notificationRoutes = [
  {
    path: '/notifications',
    name: 'notifications',
    component: () => import('../../views/NotificationsView.vue'),
    meta: { title: 'Notifications — CueBoard', requiresAuth: true },
  },
];
