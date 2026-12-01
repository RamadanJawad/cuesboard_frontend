import LiveView from '../../views/LiveView.vue';
import LiveMatchDetailsView from '../../views/LiveMatchDetailsView.vue';

export const liveRoutes = [
  {
    path: '/live',
    name: 'live',
    component: LiveView,
    alias: '/live.html',
    meta: { title: 'Live Tournaments — CueBoard' },
  },
  {
    path: '/live/matches/:id',
    name: 'live-match-detail',
    component: LiveMatchDetailsView,
    meta: { title: 'Live Match — CueBoard' },
  },
];
