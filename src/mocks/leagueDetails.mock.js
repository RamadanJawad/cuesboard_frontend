import { leagueMockItems } from './leagues.mock';
import {
  leagueMatchesByLeagueId,
  leaguePlayersByLeagueId,
  leaguePointsSystemByLeagueId,
  leagueVenuesByLeagueId,
} from './leaguePublicData.mock';
import { deriveLeagueStandings } from '../utils/leagueStandings';

function makeLeagueDetail(league) {
  const basic = league.basic || {};
  const scheduleSource = league.schedule || {};
  const formatSource = league.formatDetails || (typeof league.format === 'object' ? league.format : {});
  const additionalSource = league.additional || {};
  const registrationSource = league.registration || {};
  const description = league.description || basic.description || league.artTagline || '';
  const leaguePlayers = leaguePlayersByLeagueId[league.id] || [];
  const leagueMatches = leagueMatchesByLeagueId[league.id] || [];
  const leagueVenues = (leagueVenuesByLeagueId[league.id] || []).map((venue) => ({
    ...venue,
    leagueId: venue.leagueId || league.id,
    description: typeof venue.description === 'string' ? venue.description.trim() : '',
  }));
  const matchDays = [...new Set(leagueMatches.map((match) => {
    if (!match.date) return '';
    const date = new Date(`${match.date}T12:00:00Z`);
    return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' }).format(date);
  }).filter(Boolean))];
  const matchTimes = [...new Set(leagueMatches.map((match) => match.time).filter(Boolean))];
  const leagueFormat = typeof league.format === 'string' ? league.format : formatSource.leagueFormat;
  const gameType = league.gameType || formatSource.gameType || '';
  const pointsSystem = leaguePointsSystemByLeagueId[league.id] || formatSource.pointsSystem || '';
  const organizerName = league.organizer || basic.organizer || '';
  const standingsRows = deriveLeagueStandings(
    leaguePlayers.map((player) => ({
      approvalStatus: 'approved',
      playerId: player.id,
      playerName: player.name,
      club: player.club,
    })),
    leagueMatches,
    leaguePointsSystemByLeagueId[league.id] || '',
  );
  const standingsByPlayerId = new Map(standingsRows.map((row) => [row.playerId, row]));
  const players = leaguePlayers.map((player, index) => {
    const row = standingsByPlayerId.get(player.id);
    return {
      ...player,
      rank: row?.position || index + 1,
      wins: row?.won || 0,
      losses: row?.lost || 0,
      points: row?.points || 0,
      played: row?.played || 0,
    };
  }).sort((left, right) => left.rank - right.rank);
  const playerIndexById = new Map(players.map((player, index) => [player.id, index]));
  const standings = standingsRows.map((row) => ({
    id: row.playerId,
    leagueId: league.id,
    rank: row.position,
    name: row.name,
    image: players.find((player) => player.id === row.playerId)?.image || '',
    played: row.played,
    wins: row.won,
    drawn: row.drawn,
    losses: row.lost,
    scored: row.scored,
    conceded: row.conceded,
    difference: row.difference,
    points: row.points,
  }));
  const venueById = new Map(leagueVenues.map((venue) => [venue.id, venue]));
  const roundsByNumber = new Map();

  for (const match of leagueMatches) {
    const firstPlayer = playerIndexById.get(match.playerIds?.[0]);
    const secondPlayer = playerIndexById.get(match.playerIds?.[1]);
    const venue = venueById.get(match.venueId);
    if (firstPlayer == null || secondPlayer == null || !venue) continue;

    if (!roundsByNumber.has(match.round)) {
      roundsByNumber.set(match.round, {
        roundNumber: match.round,
        round: `Round ${match.round}`,
        date: match.date,
        matches: [],
      });
    }

    roundsByNumber.get(match.round).matches.push([
      firstPlayer,
      secondPlayer,
      match.time,
      venue.name,
      `${venue.city}, ${venue.country} · ${match.table}`,
      match.status,
      match.score,
    ]);
  }
  const matches = [...roundsByNumber.values()].sort((left, right) => left.roundNumber - right.roundNumber);

  return {
    id: league.id,
    name: league.title || basic.name,
    coverImage: league.image,
    coverCrop: league.coverCrop,
    imagePosition: league.imagePosition,
    tagline: description,
    official: false,
    countryCode: league.countryCode,
    status: league.status || registrationSource.status || '',
    season: league.season || scheduleSource.name || '',
    startDate: league.startDate || scheduleSource.startDate || '',
    endDate: league.endDate || scheduleSource.endDate || '',
    location: league.location || league.region || basic.country,
    country: league.region || basic.country || '',
    venueSummary: league.venueSummary || '',
    playerCount: league.players ?? formatSource.maxPlayers,
    maxPlayers: league.maxPlayers ?? formatSource.maxPlayers ?? registrationSource.maxPlayers,
    teamCount: league.teamCount || 0,
    format: leagueFormat,
    rounds: league.rounds ?? formatSource.rounds,
    gameType,
    entryFee: league.entryFee ?? formatSource.entryFee,
    prizePool: league.prizePool ?? formatSource.prizePool,
    currency: league.currency || formatSource.currency || 'GBP',
    association: league.association || basic.association || '',
    registrationOpen: league.registrationOpen ?? registrationSource.open,
    eventCount: league.events,
    organizer: {
      name: organizerName,
      country: league.region || basic.country || '',
      flag: league.countryCode || basic.countryCode || '',
      logo: league.organizerLogo || basic.organizerLogo || '',
    },
    follow: false,
    overview: {
      venues: leagueVenues,
      schedule: {
        seasonName: league.season || scheduleSource.name || '',
        startDate: league.startDate || scheduleSource.startDate || '',
        endDate: league.endDate || scheduleSource.endDate || '',
        matchDays: league.matchDays || scheduleSource.matchDays || matchDays,
        matchStartTime: league.matchStartTime || scheduleSource.matchStartTime || '',
        matchTimes: league.matchTimes || scheduleSource.matchTimes || matchTimes,
        timezone: league.timezone || scheduleSource.timezone || '',
        frequency: league.frequency || scheduleSource.frequency || '',
        breakWeeks: league.breakWeeks ?? scheduleSource.breakWeeks,
        playoffs: league.playoffs ?? scheduleSource.playoffs,
      },
      format: {
        gameType,
        leagueFormat,
        rounds: league.rounds ?? formatSource.rounds,
        ruleset: league.ruleset || formatSource.ruleset || '',
        raceTo: league.raceTo || formatSource.raceTo || '',
        pointsSystem,
        maxPlayers: league.maxPlayers ?? formatSource.maxPlayers ?? registrationSource.maxPlayers,
        registrationType: league.registrationType || formatSource.registrationType || registrationSource.type || '',
        joinApproval: league.joinApproval || formatSource.joinApproval || registrationSource.approval || '',
        rulesSummary: league.rulesSummary || formatSource.rulesSummary || league.additional?.rules || additionalSource.rules || '',
      },
      additionalDetails: {
        entryFee: league.entryFee ?? formatSource.entryFee,
        prizePool: league.prizePool ?? formatSource.prizePool,
        currency: league.currency || formatSource.currency || 'GBP',
        prizeNote: league.prizeNote || additionalSource.prizeNote || '',
        visibility: league.visibility || basic.visibility || '',
        welcomeMessage: league.welcomeMessage || additionalSource.welcomeMessage || '',
        notes: league.notes || additionalSource.notes || '',
        socialLinks: league.socialLinks || additionalSource.socialLinks || [],
        email: league.email || additionalSource.email || '',
        documents: league.documents || additionalSource.documents || [],
        tags: league.tags || basic.tags || additionalSource.tags || [],
        dressType: league.dressType || additionalSource.dressType || '',
      },
      standings: standings.slice(0, 5),
      registration: {
        type: league.registrationType || formatSource.registrationType || registrationSource.type || '',
        approval: league.joinApproval || formatSource.joinApproval || registrationSource.approval || '',
        open: league.registrationOpen ?? registrationSource.open,
        opensAt: league.registrationOpens || scheduleSource.registrationOpens || '',
        closesAt: league.registrationCloses || scheduleSource.registrationCloses || '',
        maxPlayers: league.maxPlayers ?? formatSource.maxPlayers ?? registrationSource.maxPlayers,
      },
      notes: league.notes || additionalSource.notes || league.welcomeMessage || additionalSource.welcomeMessage || '',
      rules: league.rules || league.additional?.rules || additionalSource.rules || league.rulesSummary || formatSource.rulesSummary || '',
      documents: league.documents || additionalSource.documents || [],
    },
    players,
    standings,
    matches,
    news: {
      featured: { title: league.title, description, image: league.image },
      articles: league.articles || [],
    },
  };
}

const leagueDetails = Object.fromEntries(leagueMockItems.map((league) => [league.id, makeLeagueDetail(league)]));

const clone = (value) => JSON.parse(JSON.stringify(value));

export const leagueDetailsMockApi = {
  async get(id) {
    const league = leagueDetails[id];
    if (!league) throw new Error(`League details are not available for “${id}”.`);
    return clone(league);
  },
};
