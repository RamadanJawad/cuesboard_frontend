import { playerList } from './players.mock';
import { deriveLeagueStandings } from '../utils/leagueStandings';

const delay = () => new Promise((resolve) => setTimeout(resolve, 90));
const weekdayIndexes = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const LEAGUE_ID = 'draft-current';

// These are existing CueBoard players. Approval state belongs to the League
// registration records, while profile fields always come from playerList.
const registrationSeed = [
  { playerId: 'player_001', approvalStatus: 'approved', checkedIn: true },
  { playerId: 'player-2', approvalStatus: 'approved', checkedIn: true },
  { playerId: 'player-3', approvalStatus: 'approved', checkedIn: true },
  { playerId: 'player-4', approvalStatus: 'approved', checkedIn: true },
  { playerId: 'player-5', approvalStatus: 'approved', checkedIn: false },
  { playerId: 'player-6', approvalStatus: 'approved', checkedIn: false },
  { playerId: 'player-7', approvalStatus: 'pending', checkedIn: false },
  { playerId: 'player-8', approvalStatus: 'pending', checkedIn: false },
];

function dateValue(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return '';
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? '' : value;
}

function addDays(value, days) {
  const source = dateValue(value);
  if (!source || !Number.isFinite(days)) return '';
  const date = new Date(`${source}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function addMonths(value, months) {
  const source = dateValue(value);
  if (!source || !Number.isFinite(months)) return '';
  const date = new Date(`${source}T12:00:00Z`);
  const dayOfMonth = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const lastDayOfMonth = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(dayOfMonth, lastDayOfMonth));
  return date.toISOString().slice(0, 10);
}

function addFrequencyInterval(value, roundIndex, frequency) {
  const interval = String(frequency || '').toLowerCase();
  if (interval === 'daily') return addDays(value, roundIndex);
  if (interval === 'monthly') return addMonths(value, roundIndex);
  if (interval === 'biweekly') return addDays(value, roundIndex * 14);
  return addDays(value, roundIndex * 7);
}

function findNextWeekday(value, weekday) {
  const targetDay = weekdayIndexes[weekday];
  if (targetDay == null) return value;
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + (targetDay - date.getUTCDay() + 7) % 7);
  return date.toISOString().slice(0, 10);
}

function registrationTimestamp(index, count, schedule) {
  const opens = dateValue(schedule?.registrationOpens);
  const closes = dateValue(schedule?.registrationCloses);
  if (!opens) return '';

  const openDate = new Date(`${opens}T12:00:00Z`);
  const closeDate = closes ? new Date(`${closes}T12:00:00Z`) : openDate;
  const difference = Math.floor((closeDate - openDate) / 86_400_000);
  const availableDays = Number.isFinite(difference) ? Math.max(0, difference) : 0;
  const dayOffset = count > 1 ? Math.floor((availableDays * (index + 1)) / (count + 1)) : 0;
  const date = addDays(opens, dayOffset);
  const hour = String(9 + (index % 8)).padStart(2, '0');
  return `${date}T${hour}:15:00Z`;
}

function createRegistrations(draft) {
  const capacity = Number(draft?.format?.maxPlayers);
  if (!Number.isInteger(capacity) || capacity < 1) return [];

  const fee = Number(draft?.format?.entryFee) || 0;
  const seeds = registrationSeed.slice(0, Math.min(capacity, playerList.length));
  return seeds.flatMap((seed, index) => {
    const player = playerList.find((item) => item.id === seed.playerId);
    if (!player) return [];
    return [{
      id: `league-registration-${player.id}`,
      leagueId: LEAGUE_ID,
      playerId: player.id,
      playerName: player.name,
      image: player.image,
      imagePosition: player.imagePosition || '',
      country: player.country,
      countryCode: player.countryCode,
      club: player.club || '',
      registeredAt: registrationTimestamp(index, seeds.length, draft.schedule),
      approvalStatus: seed.approvalStatus,
      paymentStatus: fee === 0 ? 'not_required' : 'awaiting_payment',
      checkedIn: seed.checkedIn,
    }];
  });
}

export function buildRoundRobinFixtures(roster, draft) {
  if (roster.length < 2) return [];

  const startDate = dateValue(draft?.schedule?.startDate);
  const time = String(draft?.schedule?.matchStartTime || '');
  if (!startDate || !/^\d{1,2}:\d{2}$/.test(time)) return [];

  const venueIds = (draft?.venues || []).map((venue) => venue.id).filter(Boolean);
  const configuredCycles = Number(draft?.format?.rounds);
  const cycles = Number.isInteger(configuredCycles) && configuredCycles > 0 ? configuredCycles : 1;
  const circleRoster = roster.length % 2 ? [...roster, null] : roster.slice();
  const roundCount = (circleRoster.length - 1) * cycles;
  const matchDays = (draft?.schedule?.matchDays || []).filter((day) => weekdayIndexes[day] != null);
  const frequency = draft?.schedule?.frequency;
  const breakWeeks = Math.max(0, Number(draft?.schedule?.breakWeeks) || 0);
  const completedRoundCount = Math.floor(roundCount / 2);
  const matches = [];
  let roundNumber = 0;

  for (let cycle = 0; cycle < cycles; cycle += 1) {
    let rotation = circleRoster.slice();
    for (let round = 0; round < circleRoster.length - 1; round += 1) {
      roundNumber += 1;
      const roundIndex = roundNumber - 1;
      const breakOffset = roundCount > 1
        ? Math.floor((roundIndex * breakWeeks) / (roundCount - 1)) * 7
        : 0;
      const targetDate = addDays(addFrequencyInterval(startDate, roundIndex, frequency), breakOffset);
      const preferredDay = matchDays.length ? matchDays[roundIndex % matchDays.length] : null;
      const date = preferredDay ? findNextWeekday(targetDate, preferredDay) : targetDate;

      for (let pair = 0; pair < circleRoster.length / 2; pair += 1) {
        const first = rotation[pair];
        const second = rotation[rotation.length - 1 - pair];
        if (!first || !second) continue;

        const index = matches.length;
        const fixtureDate = new Date(`${date}T${time}:00Z`);
        const isPast = fixtureDate < new Date();
        const completed = isPast && roundNumber <= completedRoundCount;
        const awaitingScore = isPast && !completed;
        const homeScore = index % 4 === 0 ? 3 : 5;
        const awayScore = index % 4 === 0 ? 5 : 2 + (index % 3);
        matches.push({
          id: `league-fixture-${String(index + 1).padStart(3, '0')}`,
          leagueId: LEAGUE_ID,
          playerIds: (roundNumber + cycle) % 2 ? [second.playerId, first.playerId] : [first.playerId, second.playerId],
          round: roundNumber,
          roundLabel: `Round ${roundNumber}`,
          dateTime: `${date}T${time}:00Z`,
          time,
          venueId: venueIds.length ? venueIds[(roundNumber - 1) % venueIds.length] : null,
          table: `Table ${pair + 1}`,
          status: completed ? 'completed' : awaitingScore ? 'awaitingScore' : 'scheduled',
          score: completed ? `${homeScore} - ${awayScore}` : '',
        });
      }
      rotation = [rotation[0], rotation[rotation.length - 1], ...rotation.slice(1, -1)];
    }
  }

  return matches;
}

function createLeagueManagementData(draft) {
  const registrations = createRegistrations(draft);
  const roster = registrations.filter((registration) => registration.approvalStatus === 'approved');
  const fixtures = buildRoundRobinFixtures(roster, draft);
  const pendingRequest = registrations.find((registration) => registration.approvalStatus === 'pending');
  const completed = fixtures.find((match) => match.status === 'completed');
  const scheduled = fixtures.find((match) => match.status === 'scheduled');
  const fee = Number(draft?.format?.entryFee) || 0;
  const venueId = draft?.venues?.find((venue) => venue.primary)?.id || draft?.venues?.[0]?.id || null;
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const startDate = dateValue(draft?.schedule?.startDate);
  const endDate = dateValue(draft?.schedule?.endDate);
  const status = startDate && today < startDate ? 'scheduled' : endDate && today > endDate ? 'completed' : 'active';
  const registrationOpens = dateValue(draft?.schedule?.registrationOpens);
  const registrationCloses = dateValue(draft?.schedule?.registrationCloses);
  const registrationOpen = Boolean(registrationOpens && registrationCloses && today >= registrationOpens && today <= registrationCloses);
  const activity = [
    registrations.find((item) => item.approvalStatus === 'approved')
      ? { id: 'league-activity-1', leagueId: LEAGUE_ID, kind: 'registration_approved', playerId: registrations.find((item) => item.approvalStatus === 'approved').playerId, date: registrations.find((item) => item.approvalStatus === 'approved').registeredAt }
      : null,
    pendingRequest
      ? { id: 'league-activity-2', leagueId: LEAGUE_ID, kind: 'registration_received', playerId: pendingRequest.playerId, date: pendingRequest.registeredAt }
      : null,
    completed
      ? { id: 'league-activity-3', leagueId: LEAGUE_ID, kind: 'fixture_completed', playerId: completed.playerIds[0], matchId: completed.id, date: completed.dateTime }
      : null,
    venueId && startDate
      ? { id: 'league-activity-4', leagueId: LEAGUE_ID, kind: 'venue_confirmed', venueId, date: `${addDays(startDate, -1)}T18:30:00Z` }
      : null,
    scheduled
      ? { id: 'league-activity-5', leagueId: LEAGUE_ID, kind: 'fixture_scheduled', playerId: scheduled.playerIds[0], matchId: scheduled.id, date: scheduled.dateTime }
      : null,
    fee > 0
      ? registrations.find((item) => item.paymentStatus === 'paid')
        ? { id: 'league-activity-6', leagueId: LEAGUE_ID, kind: 'payment_received', playerId: registrations.find((item) => item.paymentStatus === 'paid').playerId, date: registrations.find((item) => item.paymentStatus === 'paid').registeredAt }
        : null
      : null,
  ].filter(Boolean).sort((left, right) => right.date.localeCompare(left.date));

  return {
    id: LEAGUE_ID,
    status,
    registrationOpen,
    registrations,
    fixtures,
    payment: {
      method: fee > 0 ? 'manual' : 'not_required',
      paymentUrl: '',
      helperText: fee > 0 ? 'Record payment updates from the Players page.' : 'This league has no entry fee, so player payments are not required.',
    },
    activity,
  };
}

const leagueManagementById = new Map();
const leagueManagementDraftSignatures = new Map();

function appendActivity(data, kind, values = {}) {
  data.activity.unshift({ id: `league-activity-${Date.now()}`, leagueId: data.id, kind, date: new Date().toISOString(), ...values });
  data.activity = data.activity.slice(0, 8);
}

export const leagueManagementMockApi = {
  async get(id, draft) {
    await delay();
    if (id !== LEAGUE_ID) return null;
    const signature = JSON.stringify(draft || null);
    if (!leagueManagementById.has(id) || leagueManagementDraftSignatures.get(id) !== signature) {
      leagueManagementById.set(id, createLeagueManagementData(draft));
      leagueManagementDraftSignatures.set(id, signature);
    }
    return structuredClone(leagueManagementById.get(id));
  },
  async updateRegistration(id, registration) {
    await delay();
    const data = leagueManagementById.get(id);
    if (!data) return null;
    const index = data.registrations.findIndex((item) => item.id === registration.id);
    if (index < 0) return null;
    data.registrations.splice(index, 1, { ...data.registrations[index], ...registration });
    const eventKind = registration.approvalStatus === 'approved' ? 'registration_approved'
      : registration.approvalStatus === 'rejected' ? 'registration_rejected'
        : registration.paymentStatus === 'paid' ? 'payment_received' : 'payment_requested';
    if (eventKind !== 'payment_received' || data.payment.method !== 'not_required') {
      appendActivity(data, eventKind, { playerId: registration.playerId });
    }
    return structuredClone(data);
  },
  async updateFixture(id, fixture) {
    await delay();
    const data = leagueManagementById.get(id);
    if (!data) return null;
    const index = data.fixtures.findIndex((item) => item.id === fixture.id);
    if (index < 0) return null;
    data.fixtures.splice(index, 1, { ...data.fixtures[index], ...fixture });
    appendActivity(data, fixture.status === 'completed' ? 'fixture_completed' : 'fixture_scheduled', { matchId: fixture.id, playerId: fixture.playerIds?.[0] });
    return structuredClone(data);
  },
  async setRegistrationOpen(id, registrationOpen) {
    await delay();
    const data = leagueManagementById.get(id);
    if (!data) return null;
    data.registrationOpen = Boolean(registrationOpen);
    appendActivity(data, registrationOpen ? 'registration_opened' : 'registration_closed');
    return structuredClone(data);
  },
};

export { createLeagueManagementData };
