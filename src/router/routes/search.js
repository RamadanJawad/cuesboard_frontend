import SearchView from '../../views/SearchView.vue';

export const searchRoutes = [
  {
    path: '/search',
    name: 'search',
    component: SearchView,
    meta: { title: 'Search Results — CueBoard' },
  },
];
