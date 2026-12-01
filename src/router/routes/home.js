import HomeView from '../../views/HomeView.vue';

export const homeRoutes = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: { title: 'CueBoard — Tournaments, Live Matches & Rankings' },
  },
];
