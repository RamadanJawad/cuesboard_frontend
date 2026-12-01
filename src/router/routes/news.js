export const newsRoutes = [
  {
    path: '/news',
    name: 'news',
    component: () => import('../../views/NewsView.vue'),
    meta: { title: 'News — CueBoard' },
  },
  {
    path: '/news/:slug',
    name: 'news-detail',
    component: () => import('../../views/NewsDetailsView.vue'),
    meta: { title: 'News Article — CueBoard' },
  },
];
