function formatDate(value, locale, includeYear = true) {
  if (!value) return '';
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale, includeYear
    ? { month: 'short', day: 'numeric', year: 'numeric' }
    : { month: 'short', day: 'numeric' }).format(date);
}

function formatDateRange(startDate, endDate, locale) {
  if (startDate && endDate) {
    const includeStartYear = startDate.slice(0, 4) !== endDate.slice(0, 4);
    return `${formatDate(startDate, locale, includeStartYear)} – ${formatDate(endDate, locale)}`;
  }
  return formatDate(startDate || endDate, locale);
}

function formatMoney(value, currency, locale) {
  if (value == null || value === '') return '—';
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currency || 'GBP',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return String(value);
  }
}

function nullableNumber(value) {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function toOrganizerLeagueSummary({ id, league, management, locale = 'en-OM' }) {
  if (!league || !management) return null;

  const registrations = Array.isArray(management.registrations) ? management.registrations : [];
  const primaryVenue = league.venues?.find((venue) => venue.primary) || league.venues?.[0] || null;
  const startDate = league.schedule?.startDate || '';
  const endDate = league.schedule?.endDate || '';
  const entryFee = Number(league.format?.entryFee) || 0;
  const currency = league.format?.currency || 'GBP';
  const prizePool = nullableNumber(league.format?.prizePool);

  return {
    id,
    name: league.basic?.name || '',
    organizer: league.basic?.organizer || '',
    coverImage: league.basic?.cover || league.additional?.cover || '',
    coverCrop: league.basic?.coverCrop || league.additional?.coverCrop,
    seasonName: league.schedule?.seasonName || league.schedule?.name || '',
    startDate,
    endDate,
    dates: formatDateRange(startDate, endDate, locale),
    venueName: primaryVenue?.name || '',
    location: [league.basic?.city || primaryVenue?.city, league.basic?.country].filter(Boolean).join(', '),
    gameType: league.format?.gameType || '',
    format: league.format?.format || league.format?.leagueFormat || '',
    rounds: Number(league.format?.rounds) || 0,
    status: management.status || '',
    registeredPlayers: registrations.length,
    approvedPlayers: registrations.filter((registration) => registration.approvalStatus === 'approved').length,
    maxPlayers: Number(league.format?.maxPlayers) || 0,
    entryFee,
    entryFeeLabel: formatMoney(entryFee, currency, locale),
    discipline: league.format?.discipline || '',
    prizePool,
    prizePoolLabel: formatMoney(prizePool, currency, locale),
    tags: Array.isArray(league.basic?.tags) ? league.basic.tags : [],
    visibility: league.basic?.visibility || '',
    isFeatured: Boolean(league.basic?.isFeatured),
    updatedAt: league.updatedAt || '',
  };
}

export function toOrganizerLeagueCompetitionSummary(item, locale = 'en-OM') {
  if (!item) return null;
  const entryFee = nullableNumber(item.entryFee);
  const prizePool = nullableNumber(item.prizePool);
  const startDate = item.startDate || '';
  const endDate = item.endDate || '';

  return {
    id: item.id,
    name: item.name || '',
    organizer: item.organizer || '',
    coverImage: item.cover || '',
    coverCrop: null,
    seasonName: item.seasonName || '',
    startDate,
    endDate,
    dates: formatDateRange(startDate, endDate, locale),
    venueName: item.venueName || '',
    location: item.location || '',
    gameType: item.gameType || '',
    format: item.format || '',
    rounds: Number(item.rounds) || 0,
    status: item.status || '',
    registeredPlayers: nullableNumber(item.registeredPlayers),
    approvedPlayers: nullableNumber(item.approvedPlayers),
    maxPlayers: nullableNumber(item.maxPlayers),
    entryFee,
    entryFeeLabel: formatMoney(entryFee, item.currency, locale),
    discipline: item.discipline || '',
    prizePool,
    prizePoolLabel: formatMoney(prizePool, item.currency, locale),
    tags: Array.isArray(item.tags) ? item.tags.map((tag) => typeof tag === 'string' ? tag : tag?.name || '').filter(Boolean) : [],
    visibility: item.visibility || '',
    isFeatured: Boolean(item.isFeatured),
    updatedAt: item.updatedAt || '',
    currency: item.currency || '',
  };
}
