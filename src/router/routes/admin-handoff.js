export const adminHandoffRoutes = [
  {
    path: '/admin-handoff',
    name: 'admin-organizer-handoff',
    component: () => import('../../views/AdminHandoffView.vue'),
    meta: { title: 'Organizer access handoff — CueBoard' },
  },
];
