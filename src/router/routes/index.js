import { homeRoutes } from './home.js';
import { liveRoutes } from './live.js';
import { playerRoutes } from './players.js';
import { newsRoutes } from './news.js';
import { organizerRoutes } from './organizer.js';
import { leagueRoutes } from './leagues.js';
import { searchRoutes } from './search.js';
import { tournamentRoutes } from './tournaments.js';
import { authRoutes } from './auth.js';
import { accountRoutes } from './account.js';
import { adminHandoffRoutes } from './admin-handoff.js';
import { sharedScoringRoutes } from './shared-scoring.js';
import { sharedChallengeScoringRoutes } from './shared-challenge-scoring.js';
import { notificationRoutes } from './notifications.js';
import { upgradeRoutes } from './upgrade.js';
import { challengesRoutes } from './challenges.js';

export const routes = [
  ...authRoutes,
  ...accountRoutes,
  ...notificationRoutes,
  ...upgradeRoutes,
  ...challengesRoutes,
  ...adminHandoffRoutes,
  ...sharedScoringRoutes,
  ...sharedChallengeScoringRoutes,
  ...homeRoutes,
  ...liveRoutes,
  ...playerRoutes,
  ...newsRoutes,
  ...organizerRoutes,
  ...leagueRoutes,
  ...searchRoutes,
  ...tournamentRoutes,
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
];
