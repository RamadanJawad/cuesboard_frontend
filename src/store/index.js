import { createStore } from 'vuex';
import home from './modules/home';
import joinTournament from './modules/joinTournament';
import joinLeague from './modules/joinLeague';
import leagues from './modules/leagues';
import leagueDetails from './modules/leagueDetails';
import live from './modules/live';
import liveDetail from './modules/liveDetail';
import search from './modules/search';
import createTournament from './modules/createTournament';
import createLeague from './modules/createLeague';
import tournamentDetail from './modules/tournamentDetail';
import tournaments from './modules/tournaments';
import players from './modules/players';
import news from './modules/news';
import organizerArticles from './modules/organizerArticles';
import organizer from './modules/organizer';
import leagueManagement from './modules/leagueManagement';
import auth from './modules/auth';
import countries from './modules/countries';
import registrations from './modules/registrations';
import competitionInvitations from './modules/competitionInvitations';
import competitionDisciplines from './modules/competitionDisciplines';
import notifications from './modules/notifications.js';
import organizerPackages from './modules/organizerPackages.js';
import challenges from './modules/challenges.js';
import { AUTH_TOKEN_STORAGE_KEY, syncExternalAuthChange } from '../services/api/client';

export const store = createStore({
  modules: {
    home,
    joinTournament,
    joinLeague,
    leagues,
    leagueDetails,
    tournaments,
    live,
    liveDetail,
    search,
    createTournament,
    createLeague,
    tournamentDetail,
    players,
    news,
    organizerArticles,
    organizer,
    leagueManagement,
    auth,
    countries,
    registrations,
    competitionInvitations,
    competitionDisciplines,
    notifications,
    organizerPackages,
    challenges,
  },
});

store.subscribe((mutation, state) => {
  if (!mutation.type.startsWith('auth/SET_')) return;
  const auth = state.auth;
  if (auth.status !== 'authenticated' || state.organizerPackages.identity !== auth.sessionIdentity) {
    store.commit('organizerPackages/RESET_PRIVATE', auth.sessionIdentity);
  }
  if (auth.status !== 'authenticated' || state.notifications.sessionIdentity !== auth.sessionIdentity) {
    store.dispatch('notifications/clearSession', auth.sessionIdentity);
  }
});

if (typeof window !== 'undefined') {
  window.addEventListener('cuearena-auth-change', () => store.dispatch('auth/syncSession'));
  window.addEventListener('storage', (event) => {
    if (event.key === AUTH_TOKEN_STORAGE_KEY || event.key === null) syncExternalAuthChange();
  });
}
