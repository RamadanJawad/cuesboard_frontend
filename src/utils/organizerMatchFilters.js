export const ORGANIZER_MATCH_ROUND_TYPES = Object.freeze([
  'round_of_256',
  'round_of_128',
  'round_of_64',
  'round_of_32',
  'round_of_16',
  'quarter_final',
  'semi_final',
  'final',
  'regular_round',
]);

const STATUS_FILTERS = Object.freeze({
  live: { status: 'in_progress' },
  ready: { status: 'ready' },
  scheduledReady: { status: 'ready', schedule_state: 'scheduled' },
  unscheduled: { schedule_state: 'unscheduled' },
  unscheduledReady: { status: 'ready', schedule_state: 'unscheduled' },
  waitingForPlayers: { status: 'waiting_for_players' },
  completed: { status: 'completed' },
});

function positiveInteger(value, fallback) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : fallback;
}

/** Convert the Matches page controls into the exact server-side query contract. */
export function buildOrganizerMatchQuery({
  competitionId = 'all',
  competitionType = 'all',
  roundType = 'all',
  statusFilter = 'all',
  venueId = 'all',
  search = '',
  page = 1,
  perPage = 15,
} = {}) {
  const statusParams = STATUS_FILTERS[statusFilter] || {};
  const normalizedSearch = String(search ?? '').trim().slice(0, 100);
  const normalizedVenueId = venueId === 'none' ? 'unassigned' : venueId;

  return {
    ...(competitionId && competitionId !== 'all' ? { competition_id: String(competitionId) } : {}),
    ...(competitionType && competitionType !== 'all' ? { competition_type: competitionType } : {}),
    ...(roundType && roundType !== 'all' ? { round_type: roundType } : {}),
    ...statusParams,
    ...(normalizedVenueId && normalizedVenueId !== 'all' ? { venue_id: String(normalizedVenueId) } : {}),
    ...(normalizedSearch ? { search: normalizedSearch } : {}),
    page: positiveInteger(page, 1),
    per_page: Math.min(50, positiveInteger(perPage, 15)),
  };
}

export function organizerMatchStatusForFilter(value) {
  return STATUS_FILTERS[value]?.status || '';
}
