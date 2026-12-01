import { computed, unref } from 'vue';
import { useRouter } from 'vue-router';

const publicRouteNames = {
  tournament: 'tournament-detail',
  league: 'league-details',
};

export function useCompetitionPublicLink(competitionType, id) {
  const router = useRouter();

  return computed(() => {
    const competitionId = typeof id === 'function' ? id() : unref(id);
    const routeName = publicRouteNames[competitionType];
    if (!routeName || competitionId === undefined || competitionId === null || competitionId === '') return '';

    const location = competitionType === 'tournament'
      ? { name: routeName, params: { id: String(competitionId) } }
      : { name: routeName, params: { leagueId: String(competitionId) } };

    return new URL(router.resolve(location).href, window.location.origin).href;
  });
}
