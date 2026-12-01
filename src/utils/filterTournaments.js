import { DEFAULT_TOURNAMENT_FILTERS, TOURNAMENT_TIMEFRAMES } from '../constants/tournaments.js';

export function filterTournaments(items, filters = {}) {
  const activeFilters = { ...DEFAULT_TOURNAMENT_FILTERS, ...filters };
  const query = activeFilters.query.trim().toLowerCase();
  const fromDate = activeFilters.dateFrom;

  return [...items]
    .filter((tournament) => {
      const startAt = tournament.startAt || '';
      const matchesFromDate = !fromDate || (Boolean(startAt) && startAt >= fromDate);
      const matchesTimeframe = activeFilters.timeframe === TOURNAMENT_TIMEFRAMES.PAST
        ? tournament.status === 'past'
        : matchesFromDate && (activeFilters.timeframe === TOURNAMENT_TIMEFRAMES.ALL || tournament.status !== 'past');
      const searchableFields = [tournament.title, tournament.location, tournament.organizer?.name, tournament.gameType, tournament.discipline]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      const tournamentDiscipline = tournament.discipline || tournament.gameType;

      return matchesTimeframe
        && (!query || searchableFields.includes(query))
        && (activeFilters.country === DEFAULT_TOURNAMENT_FILTERS.country || tournament.playedInCountry === activeFilters.country)
        && (activeFilters.game === DEFAULT_TOURNAMENT_FILTERS.game || tournamentDiscipline === activeFilters.game);
    })
    .sort((a, b) => {
      if (activeFilters.sort === 'players') return (b.joinedPlayers || 0) - (a.joinedPlayers || 0);
      if (activeFilters.sort === 'latest') return (b.startAt || '').localeCompare(a.startAt || '');
      return (a.startAt || '9999-12-31').localeCompare(b.startAt || '9999-12-31');
    });
}
