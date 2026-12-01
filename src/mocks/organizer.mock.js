import { tournamentFixtures } from './tournaments.mock';
import { leagueMockItems } from './leagues.mock';
import { playerList } from './players.mock';
import { createTournamentDraft } from './createTournament.mock';

const tournamentIds = ['tournament_001', 'tournament_002', 'tournament_003', 'tournament_005', 'tournament_007'];
const image = '/images/european-8ball-cover.png';
const londonMastersSeedingRoster = [
  ['James Carter', 'ENG', 'england', 'England', 12, 8],
  ['Ryan Mitchell', 'ENG', 'england', 'England', 18, 14],
  ['Daniel Brooks', 'ENG', 'england', 'England', 27, 19],
  ['Sophie Williams', 'ENG', 'england', 'England', 31, 22],
  ['Mark Johnson', 'SCO', 'scotland', 'Scotland', 35, 28],
  ['Natalie Grant', 'ENG', 'england', 'England', 42, 31],
  ['Tom Edwards', 'WAL', 'wales', 'Wales', 47, 36],
  ['Liam Parker', 'ENG', 'england', 'England', 53, 40],
  ['Oliver Bennett', 'ENG', 'england', 'England', 58, 45],
  ['Chloe Harris', 'ENG', 'england', 'England', 62, 52],
  ['Jack Wilson', 'SCO', 'scotland', 'Scotland', 67, 56],
  ['Ethan Clarke', 'ENG', 'england', 'England', 72, 61],
  ['Lucas Wright', 'WAL', 'wales', 'Wales', 78, 69],
  ['Ben Foster', 'ENG', 'england', 'England', 85, 73],
  ['Harry Collins', 'ENG', 'england', 'England', 91, 81],
  ['Alex Turner', 'IRL', 'ie', 'Ireland', 96, 88],
  ['Cameron Reed', 'ENG', 'england', 'England', 104, 95],
  ['Emily Shaw', 'WAL', 'wales', 'Wales', 109, 101],
  ['Finlay Murray', 'SCO', 'scotland', 'Scotland', 113, 106],
  ['Amira Patel', 'ENG', 'england', 'England', 118, 109],
  ['Rhys Morgan', 'WAL', 'wales', 'Wales', 122, 114],
  ['George Ellis', 'ENG', 'england', 'England', 127, 118],
  ["Sean O'Connell", 'IRL', 'ie', 'Ireland', 131, 123],
  ['Iain Campbell', 'SCO', 'scotland', 'Scotland', 136, 128],
  ['Holly Cooper', 'ENG', 'england', 'England', 141, 133],
  ['Dylan Price', 'WAL', 'wales', 'Wales', 146, 137],
  ['Maya Ahmed', 'ENG', 'england', 'England', 150, 142],
  ['Callum Reid', 'SCO', 'scotland', 'Scotland', 155, 146],
  ['Ellie Foster', 'ENG', 'england', 'England', 160, 151],
  ['Cian Murphy', 'IRL', 'ie', 'Ireland', 164, 155],
  ['Oliver James', 'ENG', 'england', 'England', 169, 160],
  ['Morgan Lewis', 'WAL', 'wales', 'Wales', 173, 164],
].map(([name, countryShort, countryCode, country, internationalRank, cueArenaRank], index) => {
  const number = String(index + 1).padStart(2, '0');
  return {
    id: `london-seeding-${number}`,
    playerId: `london-player-${number}`,
    name,
    image: index < 16 ? `/images/seeding-players/player-${number}.png` : '',
    country,
    countryCode,
    countryShort,
    internationalRank,
    cueArenaRank,
    approvalStatus: 'approved',
    paymentStatus: 'paid',
    checkedIn: false,
    seed: index + 1,
  };
});
const roundRobinGroupsBySeed = ['A', 'B', 'C', 'D', 'D', 'C', 'B', 'A', 'A', 'B', 'C', 'D', 'D', 'C', 'B', 'A'];
const roundRobinSeedingRoster = londonMastersSeedingRoster.slice(0, 16).map((player, index) => ({
  ...player,
  id: `rr-seeding-${String(index + 1).padStart(2, '0')}`,
  playerId: `rr-player-${String(index + 1).padStart(2, '0')}`,
  image: `/images/seeding-players/player-${String(index + 1).padStart(2, '0')}.png`,
  seed: index + 1,
  group: roundRobinGroupsBySeed[index],
}));
const londonMatchPlayers = [
  ['james-wilson', 'James Wilson', 3, 1], ['ryan-clarke', 'Ryan Clarke', 11, 2],
  ['mark-selby', 'Mark Selby', 1, 3], ['liam-brooks', 'Liam Brooks', 9, 4],
  ['david-morton', 'David Morton', 5, 5], ['chris-taylor', 'Chris Taylor', 13, 6],
  ['tom-harris', 'Tom Harris', 4, 7], ['alex-greene', 'Alex Greene', 12, 8],
  ['sam-patel', 'Sam Patel', 6, 9], ['ethan-wright', 'Ethan Wright', 14, 10],
  ['daniel-cross', 'Daniel Cross', 7, 11], ['luke-martin', 'Luke Martin', 15, 12],
  ['jack-bennett', 'Jack Bennett', 8, 13], ['oliver-grant', 'Oliver Grant', 16, 14],
  ['matthew-hayes', 'Matthew Hayes', 10, 15], ['nathan-cole', 'Nathan Cole', 2, 16],
].map(([id, name, seed, imageIndex]) => ({
  id,
  name,
  seed,
  country: 'England',
  countryCode: 'england',
  image: `/images/seeding-players/player-${String(imageIndex).padStart(2, '0')}.png`,
}));
const londonQualificationPlayers = londonMastersSeedingRoster.slice(0, 16).map((player) => ({
  id: `london-match-${player.playerId}`,
  name: player.name,
  seed: player.seed,
  country: player.country,
  countryCode: player.countryCode,
  image: player.image,
}));
const londonMatchPlayerCatalog = [...londonMatchPlayers, ...londonQualificationPlayers];
const londonQuarterfinalMatches = [
  { id: 'london-qf-1', playerIds: ['james-wilson', 'ryan-clarke'], roundKey: 'quarterfinal', table: 'Table 1', scheduledAt: '2026-01-16T14:00', time: '14:00', venueId: 'venue_london', venueArea: 'Main Hall', status: 'completed', score: '7 - 4' },
  { id: 'london-qf-2', playerIds: ['mark-selby', 'liam-brooks'], roundKey: 'quarterfinal', table: 'Table 2', scheduledAt: '2026-01-16T14:00', time: '14:00', venueId: 'venue_london', venueArea: 'Main Hall', status: 'inProgress', score: '4 - 3' },
  { id: 'london-qf-3', playerIds: ['david-morton', 'chris-taylor'], roundKey: 'quarterfinal', table: 'Table 3', scheduledAt: '2026-01-16T16:00', time: '16:00', venueId: 'venue_london', venueArea: 'Main Hall', status: 'scheduled', score: '' },
  { id: 'london-qf-4', playerIds: ['tom-harris', 'alex-greene'], roundKey: 'quarterfinal', table: 'Table 4', scheduledAt: '2026-01-16T16:00', time: '16:00', venueId: 'venue_london', venueArea: 'Main Hall', status: 'scheduled', score: '' },
  { id: 'london-qf-5', playerIds: ['sam-patel', 'ethan-wright'], roundKey: 'quarterfinal', table: '', scheduledAt: '2026-01-16T18:30', time: '18:30', venueId: 'venue_london', venueArea: 'Main Hall', status: 'noTable', score: '' },
  { id: 'london-qf-6', playerIds: ['daniel-cross', 'luke-martin'], roundKey: 'quarterfinal', table: 'Table 6', scheduledAt: '2026-01-16T18:30', time: '18:30', venueId: 'venue_london', venueArea: 'Main Hall', status: 'awaitingScore', score: '7 - 6' },
  { id: 'london-qf-7', playerIds: ['jack-bennett', 'oliver-grant'], roundKey: 'quarterfinal', table: '', scheduledAt: '2026-01-16T20:30', time: '20:30', venueId: 'venue_london', venueArea: 'Main Hall', status: 'noTable', score: '' },
  { id: 'london-qf-8', playerIds: ['matthew-hayes', 'nathan-cole'], roundKey: 'quarterfinal', table: 'Table 7', scheduledAt: '2026-01-16T20:30', time: '20:30', venueId: 'venue_london', venueArea: 'Main Hall', status: 'completed', score: '7 - 5' },
];
const londonRoundOf16Matches = londonQuarterfinalMatches.flatMap((match, matchIndex) => match.playerIds.map((winnerId, winnerIndex) => {
  const player = londonMatchPlayers.find((item) => item.id === winnerId);
  const opponent = londonQualificationPlayers[matchIndex * 2 + winnerIndex];
  const slot = String(10 + Math.floor(matchIndex / 4) * 3).padStart(2, '0');
  return {
    id: `london-r16-${matchIndex * 2 + winnerIndex + 1}`,
    playerIds: [winnerId, opponent.id],
    roundKey: 'round16',
    table: `Table ${matchIndex * 2 + winnerIndex + 1}`,
    scheduledAt: `2026-01-15T${slot}:00`,
    time: `${slot}:00`,
    venueId: 'venue_london',
    venueArea: 'Main Hall',
    status: 'completed',
    score: `${6 + (player.seed % 2)} - ${3 + (opponent.seed % 3)}`,
  };
}));
const organizerTournamentRecords = [
  { id: 'organizer_london_masters', title: 'London Masters Open', coverTitle: 'LONDON', startAt: '2025-04-12', endAt: '2025-04-14', location: 'London Cue Club, London', joinedPlayers: 48, maxPlayers: 64, gameType: 'UK Blackball', cover: '/images/background.png', coverTone: 'london' },
  { id: 'organizer_round_robin_cup', title: 'Manchester Round Robin Cup', coverTitle: 'ROUND ROBIN CUP', startAt: '2026-11-14', endAt: '2026-11-15', location: 'Manchester Pool Club', joinedPlayers: 16, maxPlayers: 16, gameType: '9 Ball', cover: '/images/european-8ball-cover.png', coverTone: 'spring', format: 'Round Robin', entryFee: '£25' },
  { id: 'organizer_spring_classic', title: 'Spring Classic', coverTitle: 'SPRING CLASSIC', startAt: '2025-05-03', endAt: '2025-05-05', location: 'Manchester Pool Club', joinedPlayers: 32, maxPlayers: 48, gameType: 'UK Blackball', cover: '/images/european-8ball-cover.png', coverTone: 'spring' },
  { id: 'organizer_cuearena_open', title: 'CueBoard Open', coverTitle: 'CueBoard OPEN', startAt: '2025-06-07', endAt: '2025-06-09', location: 'Birmingham Snooker & Pool Centre', joinedPlayers: 64, maxPlayers: 64, gameType: 'UK Blackball', cover: '/images/background.png', coverTone: 'arena' },
  { id: 'organizer_mosconi_qualifier', title: 'Mosconi Qualifier', coverTitle: 'MOSCONI QUALIFIER', startAt: '2025-08-16', endAt: '2025-08-17', location: 'Leeds Pool Club', joinedPlayers: 0, maxPlayers: 32, gameType: 'UK Blackball', cover: '/images/european-8ball-cover.png', coverTone: 'mosconi' },
  { id: 'organizer_summer_series', title: 'Summer Series', coverTitle: 'SUMMER SERIES', startAt: '2025-07-12', endAt: '2025-07-13', location: 'Bristol Pool Club', joinedPlayers: 40, maxPlayers: 48, gameType: '9 Ball', cover: '/images/background.png', coverTone: 'summer' },
  { id: 'organizer_winter_invitational', title: 'Winter Invitational', coverTitle: 'WINTER INVITATIONAL', startAt: '2024-12-06', endAt: '2024-12-08', location: 'Nottingham Pool Club', joinedPlayers: 56, maxPlayers: 64, gameType: 'UK Blackball', cover: '/images/background.png', coverTone: 'winter' },
].map((item) => ({
  ...item,
  organizer: { name: 'UK Pool Association', countryCode: 'GB', countryName: 'United Kingdom' },
  playedInCountry: 'United Kingdom',
  format: item.format || 'Single Elimination',
  entryFee: item.entryFee || '£35',
}));
const organizerTournamentStatus = {
  organizer_london_masters: 'published',
  organizer_round_robin_cup: 'published',
  organizer_spring_classic: 'published',
  organizer_cuearena_open: 'published',
  organizer_mosconi_qualifier: 'draft',
  organizer_summer_series: 'published',
  organizer_winter_invitational: 'completed',
};
const organizerTournamentDetails = {
  organizer_london_masters: {
    title: 'London Masters Open',
    cover: '/images/london-masters-open-2026.svg',
    startAt: '2025-05-23',
    endAt: '2025-05-26',
    dateRange: 'May 23 – May 26, 2025',
    duration: '4 days',
    location: 'Manchester Pool Club, London',
    overviewLocation: 'Manchester Pool Club, London',
    venueIds: ['venue_london'],
    venueName: 'Manchester Pool Club',
    venueImage: '/images/european-8ball-cover.png',
    gameType: '8 Ball',
    entryFee: '£35',
    joinedPlayers: 32,
    maxPlayers: 32,
    format: 'Double Elimination',
    seedingPlayers: londonMastersSeedingRoster,
    matchManagement: {
      pageTitle: 'London Masters Open 2026',
      players: londonMatchPlayerCatalog,
      matches: [...londonRoundOf16Matches, ...londonQuarterfinalMatches],
      roundProgress: [
        { roundKey: 'qualifiers', total: 10, completed: 10 },
        { roundKey: 'round16', total: 16, completed: 16 },
        { roundKey: 'quarterfinal', total: 8, completed: 2 },
        { roundKey: 'semifinal', total: 2, completed: 0 },
        { roundKey: 'final', total: 1, completed: 0 },
      ],
      disputes: 0,
      tableOverview: { inUse: 6, available: 2, unassigned: 2, maintenance: 0 },
      topSeeds: ['mark-selby', 'nathan-cole', 'james-wilson', 'tom-harris'],
    },
    bracketDates: ['May 23', 'May 24', 'May 25', 'May 26', 'May 26'],
    competitionFormat: 'Main Event + Plate',
    ranking: 'National Ranking',
    description: 'The London Masters Open returns in 2026, bringing together top pool players from across the UK and Europe for a world-class weekend of competition at the London Cue Club.',
    registrationRules: {
      approvalMethod: 'Manual Approval (Organizer Review)',
      paymentRequired: 'Yes – Must be paid to confirm entry',
      registrationOpens: 'Jan 1, 2026, 00:00',
      registrationCloses: 'Apr 8, 2026, 23:59',
      playerEligibility: 'Open to all players (UK & International)',
      maxPlayers: 128,
      waitlist: 'Enabled (automatically from 129th entry)',
    },
    payment: {
      provider: 'Stripe (CueBoard Payments)',
      providerBrand: 'Stripe',
      entryFee: '£35.00',
      processingFeeNote: 'Includes CueBoard processing fees',
      paymentUrl: 'https://cuesboard.com/pay/london-masters-2026',
      helperText: 'Share this link with players to collect payments securely.',
    },
    registrationSummary: { approved: 92, pending: 18, paid: 84, awaitingPayment: 8, total: 128 },
    playerManagement: {
      dateRange: 'Apr 10 – Apr 19, 2026',
      location: 'London Cue Club, London',
      entryFee: '£40',
      gameType: 'UK Blackball',
      type: 'Tournament',
      summary: {
        total: 128,
        max: 128,
        approved: 86,
        approvedPct: 67,
        pendingPayment: 24,
        pendingPaymentPct: 19,
        rejected: 8,
        rejectedPct: 6,
        checkedIn: 42,
        checkedInPct: 33,
      },
    },
    activity: [
      { id: 'london_activity_1', title: 'Payment link sent to James Walker', detail: 'Registration #1287', timeLabel: '2 hours ago', icon: 'org-card', tone: 'info' },
      { id: 'london_activity_2', title: 'Player approved: Sarah Mitchell', detail: 'Registration #1286', timeLabel: '4 hours ago', icon: 'org-check-circle', tone: 'success' },
      { id: 'london_activity_3', title: 'Match seeded', detail: 'Round 1 seeding completed (128 players)', timeLabel: '6 hours ago', icon: 'org-bracket', tone: 'warning' },
      { id: 'london_activity_4', title: 'Venue added: London Cue Club - Table 4', detail: 'Added to Main Event', timeLabel: '1 day ago', icon: 'org-pin', tone: 'info' },
      { id: 'london_activity_5', title: 'Player registered: Daniel Carter', detail: 'Registration #1285', timeLabel: '1 day ago', icon: 'org-user-plus', tone: 'neutral' },
      { id: 'london_activity_6', title: 'Payment received from Tom Bennett', detail: '£35.00 · Registration #1284', timeLabel: '1 day ago', icon: 'org-card', tone: 'success' },
    ],
    schedule: [
      { date: '2026-04-10', dayLabel: 'Fri', events: [{ time: '09:00', label: 'Player Check-in & Registration' }, { time: '10:00', label: 'Round 1 – Main Event' }, { time: '19:00', label: 'Round 2 – Main Event' }] },
      { date: '2026-04-11', dayLabel: 'Sat', events: [{ time: '09:30', label: "Winner's Bracket Rounds" }, { time: '14:00', label: "Loser's Bracket Rounds" }, { time: '19:00', label: 'Quarter Finals (Both Brackets)' }] },
      { date: '2026-04-12', dayLabel: 'Sun', events: [{ time: '10:00', label: 'Semi Finals (Main Event & Plate)' }, { time: '18:00', label: 'Finals – Plate Event' }, { time: '19:00', label: 'Prize Ceremony' }] },
    ],
  },
  organizer_round_robin_cup: {
    title: 'Manchester Round Robin Cup',
    cover: '/images/european-8ball-cover.png',
    startAt: '2026-11-14',
    endAt: '2026-11-15',
    dateRange: 'November 14 – November 15, 2026',
    duration: '2 days',
    location: 'Manchester Pool Club, Manchester',
    overviewLocation: 'Manchester Pool Club, Manchester',
    venueIds: ['venue_london'],
    venueName: 'Manchester Pool Club',
    venueImage: '/images/european-8ball-cover.png',
    gameType: '9 Ball',
    entryFee: '£25',
    joinedPlayers: 16,
    maxPlayers: 16,
    format: 'Round Robin',
    competitionFormat: '4 groups of 4 · Top 2 advance',
    description: 'A 16-player 9-ball event split into four round-robin groups. Every player meets the other players in their group, and the top two in each group advance to the quarter-finals.',
    roundRobinRules: {
      groupCount: 4,
      playersPerGroup: 4,
      roundsPerGroup: 3,
      groupMatches: 24,
      qualifiersPerGroup: 2,
      advancement: 'Top 2 from each group advance to the quarter-finals',
      pointsSystem: { win: 3, loss: 0, tieBreak: 'frameDifference' },
    },
    seedingPlayers: roundRobinSeedingRoster,
    bracketDates: ['November 14', 'November 15'],
    ranking: 'Regional Ranking',
    registrationSummary: { approved: 16, pending: 0, paid: 16, awaitingPayment: 0, total: 16 },
    registrationRules: {
      approvalMethod: 'Organizer approval',
      paymentRequired: 'Yes – payment confirms entry',
      registrationOpens: 'Aug 1, 2026, 09:00',
      registrationCloses: 'Nov 1, 2026, 23:59',
      playerEligibility: 'Open to all players',
      maxPlayers: 16,
      waitlist: 'Enabled',
    },
    payment: {
      provider: 'CueBoard Payments',
      entryFee: '£25.00',
      processingFeeNote: 'Entry fee',
      paymentUrl: '',
      helperText: 'Payments are confirmed by the organizer.',
    },
    playerManagement: {
      dateRange: 'Nov 14 – Nov 15, 2026',
      location: 'Manchester Pool Club, Manchester',
      entryFee: '£25',
      gameType: '9 Ball',
      type: 'Tournament',
      summary: { total: 16, max: 16, approved: 16, approvedPct: 100, pendingPayment: 0, pendingPaymentPct: 0, rejected: 0, rejectedPct: 0, checkedIn: 0, checkedInPct: 0 },
    },
    matchManagement: {
      pageTitle: 'Manchester Round Robin Cup',
      players: [],
      matches: [],
      roundProgress: [],
      disputes: 0,
      tableOverview: { inUse: 0, available: 8, unassigned: 0, maintenance: 0 },
      topSeeds: [],
    },
    activity: [],
    schedule: [
      { date: '2026-11-14', dayLabel: 'Sat', events: [{ time: '09:00', label: 'Group Stage · Rounds 1 and 2' }, { time: '17:00', label: 'Group Stage · Round 3' }] },
      { date: '2026-11-15', dayLabel: 'Sun', events: [{ time: '10:00', label: 'Quarter-finals' }, { time: '14:00', label: 'Semi-finals' }, { time: '17:00', label: 'Final' }] },
    ],
  },
};
const registrationRows = [
  { id: 'registration_1', playerId: 'player_001', playerName: 'James Carter', club: 'South London SC', country: 'England', countryCode: 'england', countryShort: 'ENG', registeredAt: '2026-01-12T10:24:00', entryFee: '£40', paymentStatus: 'paid', approvalStatus: 'approved', checkedIn: true, seed: 1 },
  { id: 'registration_2', playerId: 'player-2', playerName: 'Ryan Mitchell', club: 'Croydon Pool Club', country: 'Scotland', countryCode: 'scotland', countryShort: 'SCO', registeredAt: '2026-01-14T09:11:00', entryFee: '£40', paymentStatus: 'pending', approvalStatus: 'pending', checkedIn: false, seed: 2 },
  { id: 'registration_3', playerId: 'player-3', playerName: 'Sophie Williams', club: 'Reading SC', country: 'England', countryCode: 'england', countryShort: 'ENG', registeredAt: '2026-01-14T11:03:00', entryFee: '£40', paymentStatus: 'paid', approvalStatus: 'approved', checkedIn: true, seed: 3 },
  { id: 'registration_4', playerId: 'player-5', playerName: 'Daniel Brooks', club: 'Bristol 8 Ball Club', country: 'Wales', countryCode: 'wales', countryShort: 'WAL', registeredAt: '2026-01-15T14:20:00', entryFee: '£40', paymentStatus: 'paid', approvalStatus: 'approved', checkedIn: false, seed: 4 },
  { id: 'registration_5', playerId: 'player-6', playerName: 'Natalie Grant', club: 'Manchester Pool Club', country: 'England', countryCode: 'england', countryShort: 'ENG', registeredAt: '2026-01-16T16:32:00', entryFee: '£40', paymentStatus: 'pending', approvalStatus: 'pending', checkedIn: false, seed: null },
  { id: 'registration_6', playerId: 'player-7', playerName: 'Chris Evans', club: 'Leeds Cue Club', country: 'Ireland', countryCode: 'ie', countryShort: 'IRL', registeredAt: '2026-01-17T09:18:00', entryFee: '£40', paymentStatus: 'paid', approvalStatus: 'approved', checkedIn: true, seed: 5 },
  { id: 'registration_7', playerId: 'player-8', playerName: 'Olivia Barnes', club: 'Cambridge Pool Club', country: 'England', countryCode: 'england', countryShort: 'ENG', registeredAt: '2026-01-17T11:47:00', entryFee: '£40', paymentStatus: 'pending', approvalStatus: 'pending', checkedIn: false, seed: null },
  { id: 'registration_8', playerId: 'player-10', playerName: 'Mark Davies', club: 'Nottingham SC', country: 'Scotland', countryCode: 'scotland', countryShort: 'SCO', registeredAt: '2026-01-18T13:05:00', entryFee: '£40', paymentStatus: 'paid', approvalStatus: 'approved', checkedIn: true, seed: 6 },
];

const joinRequestPlayers = [
  { id: 'request-player-01', name: 'James Carter', club: 'South London SC', image: '/images/seeding-players/player-01.png' },
  { id: 'request-player-02', name: 'Ryan Mitchell', club: 'Croydon Pool Club', image: '/images/seeding-players/player-02.png' },
  { id: 'request-player-03', name: 'Sophie Williams', club: 'Reading SC', image: '/images/seeding-players/player-03.png' },
  { id: 'request-player-04', name: 'Daniel Brooks', club: 'Bristol 8 Ball Club', image: '/images/seeding-players/player-04.png' },
  { id: 'request-player-05', name: 'Natalie Grant', club: 'Manchester Pool Club', image: '/images/seeding-players/player-05.png' },
  { id: 'request-player-06', name: 'Chris Evans', club: 'Leeds Cue Club', image: '/images/seeding-players/player-06.png' },
  { id: 'request-player-07', name: 'Olivia Barnes', club: 'Cambridge Pool Club', image: '/images/seeding-players/player-07.png' },
  { id: 'request-player-08', name: 'Mark Davies', club: 'Nottingham SC', image: '/images/seeding-players/player-08.png' },
  { id: 'request-player-09', name: 'Emma Collins', club: 'Kent Pool Club', image: '/images/seeding-players/player-09.png' },
  { id: 'request-player-10', name: 'Luke Harris', club: 'Sheffield SC', image: '/images/seeding-players/player-10.png' },
  { id: 'request-player-11', name: 'Amelia Patel', club: 'London City Pool', image: '/images/seeding-players/player-11.png' },
  { id: 'request-player-12', name: 'Ethan Wright', club: 'Oxford Cue Club', image: '/images/seeding-players/player-12.png' },
  { id: 'request-player-13', name: 'Jack Wilson', club: 'Glasgow Pool Hall', image: '/images/seeding-players/player-13.png' },
  { id: 'request-player-14', name: 'Chloe Harris', club: 'Bristol Cue Club', image: '/images/seeding-players/player-14.png' },
];
const joinRequestCompetitions = [
  { id: 'join_comp_london', title: 'London Masters Open', startAt: '2026-05-12', endAt: '2026-05-14', cover: '/images/background.png' },
  { id: 'join_comp_uk_league', title: 'UK Blackball League', startAt: '2026-01-10', endAt: '2026-04-18', cover: '/images/european-8ball-cover.png' },
  { id: 'join_comp_spring', title: 'Spring Classic', startAt: '2026-05-03', endAt: '2026-05-05', cover: '/images/background.png' },
  { id: 'join_comp_summer', title: 'Summer Series', startAt: '2026-06-07', endAt: '2026-06-09', cover: '/images/background.png' },
  { id: 'join_comp_northern', title: 'Northern Challenge', startAt: '2026-03-15', endAt: '2026-03-16', cover: '/images/european-8ball-cover.png' },
  { id: 'join_comp_midlands', title: 'Midlands Open', startAt: '2026-04-25', endAt: '2026-04-27', cover: '/images/background.png' },
  { id: 'join_comp_womens', title: 'Women’s Tour Q2', startAt: '2026-06-14', endAt: '2026-06-15', cover: '/images/background.png' },
];
const joinRequests = [
  ['James Carter', 'join_comp_london', 'tournament', '£25', '2026-04-14T10:24:00', 'pending', 'unpaid'],
  ['Ryan Mitchell', 'join_comp_uk_league', 'league', '£40', '2026-04-14T09:11:00', 'pending', 'awaiting_payment'],
  ['Sophie Williams', 'join_comp_spring', 'tournament', '£25', '2026-04-13T18:32:00', 'pending', 'awaiting_payment'],
  ['Daniel Brooks', 'join_comp_uk_league', 'league', '£40', '2026-04-13T14:20:00', 'pending', 'payment_sent'],
  ['Natalie Grant', 'join_comp_summer', 'tournament', '£30', '2026-04-12T21:05:00', 'approved', 'paid'],
  ['Chris Evans', 'join_comp_northern', 'tournament', '£20', '2026-04-12T16:44:00', 'pending', 'unpaid'],
  ['Olivia Barnes', 'join_comp_uk_league', 'league', '£40', '2026-04-12T11:18:00', 'pending', 'awaiting_payment'],
  ['Mark Davies', 'join_comp_midlands', 'tournament', 'Free', '2026-04-11T19:22:00', 'pending', 'unpaid'],
  ['Emma Collins', 'join_comp_womens', 'tournament', '£25', '2026-04-11T13:07:00', 'rejected', 'unpaid'],
  ['Luke Harris', 'join_comp_uk_league', 'league', '£40', '2026-04-10T09:15:00', 'approved', 'paid'],
  ['Amelia Patel', 'join_comp_london', 'tournament', '£25', '2026-04-09T18:42:00', 'approved', 'paid'],
  ['Ethan Wright', 'join_comp_spring', 'tournament', '£25', '2026-04-09T14:36:00', 'approved', 'paid'],
  ['Jack Wilson', 'join_comp_northern', 'tournament', '£20', '2026-04-08T12:03:00', 'approved', 'awaiting_payment'],
  ['Chloe Harris', 'join_comp_london', 'tournament', '£25', '2026-04-08T10:12:00', 'pending', 'payment_sent'],
].map(([name, competitionId, type, entryFee, requestDate, approvalStatus, paymentStatus], index) => ({
  id: `request_${index + 1}`,
  playerId: `request-player-${String(index + 1).padStart(2, '0')}`,
  playerName: name,
  club: joinRequestPlayers[index].club,
  competitionId,
  type,
  entryFee,
  requestDate,
  approvalStatus,
  paymentStatus,
  status: approvalStatus === 'approved' || approvalStatus === 'rejected' ? approvalStatus : paymentStatus === 'payment_sent' ? 'paymentSent' : paymentStatus === 'awaiting_payment' ? 'awaitingPayment' : 'pending',
}));

export const organizerMockData = {
  organizer: {
    id: 'organizer_ukpa', name: 'UK Pool Association', logo: image, verified: true,
    memberCount: 128, competitionCount: 12, established: 2008,
  },
  organizerTournaments: organizerTournamentRecords,
  tournamentDetails: organizerTournamentDetails,
  organizerTournamentStatus,
  tournamentIds,
  tournaments: tournamentIds.map((id) => tournamentFixtures.find((item) => item.id === id)).filter(Boolean),
  players: playerList,
  tournamentStatus: {
    tournament_001: 'published', tournament_002: 'published', tournament_003: 'published',
    tournament_005: 'draft', tournament_007: 'completed',
  },
  tournamentDraft: createTournamentDraft,
  leagues: leagueMockItems,
  leagueManagement: {
    league_001: { startAt: '2026-01-10', endAt: '2026-04-18', rounds: 12, venueCount: 12, state: 'active' },
    league_002: { startAt: '2026-01-10', endAt: '2026-04-18', rounds: 14, venueCount: 12, state: 'active' },
    league_003: { startAt: '2026-02-01', endAt: '2026-07-19', rounds: 12, venueCount: 8, state: 'active' },
    league_004: { startAt: '2026-03-08', endAt: '2026-08-16', rounds: 10, venueCount: 6, state: 'active' },
    league_005: { startAt: '2026-04-05', endAt: '2026-09-13', rounds: 10, venueCount: 6, state: 'active' },
    league_006: { startAt: '2026-04-12', endAt: '2026-06-21', rounds: 7, venueCount: 4, state: 'draft' },
    league_008: { startAt: '2025-09-06', endAt: '2025-12-14', rounds: 12, venueCount: 10, state: 'completed' },
  },
  activeCompetitionsUsingVenues: 14,
  venues: [
    { id: 'venue_london', name: 'London Cue Club', city: 'London', country: 'United Kingdom', address: '123 Fleet Street, London, EC4A 2BE', tableCount: 8, tables: 8, contactPerson: '', contactNumber: '', image: '/images/background.png', notes: '', lat: 51.5074, lng: -0.1278, competitionCount: 5, active: true, isDefault: true },
    { id: 'venue_manchester', name: 'Manchester Pool Club', city: 'Manchester', country: 'United Kingdom', address: '56 King Street, Manchester, M2 4FN', tableCount: 10, tables: 10, contactPerson: '', contactNumber: '', image: '/images/european-8ball-cover.png', notes: '', lat: 53.4808, lng: -2.2426, competitionCount: 4, active: true, isDefault: false },
    { id: 'venue_birmingham', name: 'Birmingham Billiards', city: 'Birmingham', country: 'United Kingdom', address: '78 Broad Street, Birmingham, B1 2HT', tableCount: 8, tables: 8, contactPerson: '', contactNumber: '', image: '/images/background.png', notes: '', lat: 52.4862, lng: -1.8904, competitionCount: 3, active: true, isDefault: false },
    { id: 'venue_leeds', name: 'Leeds Cue Sports', city: 'Leeds', country: 'United Kingdom', address: 'Unit 3, Sovereign Square, Leeds, LS1 4AG', tableCount: 6, tables: 6, contactPerson: '', contactNumber: '', image: '/images/background.png', notes: '', lat: 53.8008, lng: -1.5491, competitionCount: 2, active: true, isDefault: false },
    { id: 'venue_liverpool', name: 'Liverpool Hall', city: 'Liverpool', country: 'United Kingdom', address: '45 Dale Street, Liverpool, L2 2AH', tableCount: 9, tables: 9, contactPerson: '', contactNumber: '', image: '/images/european-8ball-cover.png', notes: '', lat: 53.4084, lng: -2.9916, competitionCount: 3, active: true, isDefault: false },
    { id: 'venue_glasgow', name: 'Glasgow Snooker Club', city: 'Glasgow', country: 'United Kingdom', address: '112 Sauchiehall Street, Glasgow, G2 3DH', tableCount: 7, tables: 7, contactPerson: '', contactNumber: '', image: '/images/background.png', notes: '', lat: 55.8642, lng: -4.2518, competitionCount: 2, active: true, isDefault: false },
  ],
  defaultVenueId: 'venue_london',
  joinRequestPlayers,
  joinRequestCompetitions,
  joinRequests,
  matches: [
    { id: 'organizer_match_1', playerIds: ['player_001', 'player-2'], competitionId: 'tournament_001', dateTime: '2026-10-02T19:00:00', round: 'Quarterfinal', venueId: 'venue_london', status: 'live', score: '4 - 2', streamUrl: 'https://youtube.com/live/cuearena' },
    { id: 'organizer_match_2', playerIds: ['player-3', 'player-5'], competitionId: 'tournament_002', dateTime: '2026-10-02T20:30:00', round: 'Semifinal', venueId: 'venue_manchester', status: 'scheduled', score: '', streamUrl: '' },
    { id: 'organizer_match_3', playerIds: ['player-6', 'player-7'], competitionId: 'league_002', dateTime: '2026-10-03T18:00:00', round: 'Round 12', venueId: null, status: 'notScheduled', score: '', streamUrl: '' },
    { id: 'organizer_match_4', playerIds: ['player-8', 'player-9'], competitionId: 'league_001', dateTime: '2026-10-03T20:00:00', round: 'Round 8', venueId: 'venue_birmingham', status: 'awaitingScore', score: '', streamUrl: '' },
    { id: 'organizer_match_5', playerIds: ['player-10', 'player-4'], competitionId: 'tournament_005', dateTime: '2026-10-04T19:30:00', round: 'Round of 16', venueId: 'venue_leeds', status: 'completed', score: '6 - 3', streamUrl: '' },
  ],
  tournament: {
    registrations: registrationRows,
    activity: [
      { id: 'activity_1', kind: 'payment', playerId: 'player_001', date: '2026-04-14T10:24:00' },
      { id: 'activity_2', kind: 'approved', playerId: 'player-3', date: '2026-04-14T09:11:00' },
      { id: 'activity_3', kind: 'seeded', playerId: null, date: '2026-04-13T18:32:00' },
      { id: 'activity_4', kind: 'venue', playerId: null, date: '2026-04-12T14:20:00' },
    ],
    matches: [
      { id: 'tm_1', playerIds: ['player_001', 'player-2'], roundKey: 'round16', table: 'Table 1', time: '2026-10-10T14:00:00', venueId: 'venue_london', status: 'completed', score: '7 - 4' },
      { id: 'tm_2', playerIds: ['player-3', 'player-5'], roundKey: 'round16', table: 'Table 2', time: '2026-10-10T16:00:00', venueId: 'venue_manchester', status: 'scheduled', score: '' },
      { id: 'tm_3', playerIds: ['player-6', 'player-7'], roundKey: 'quarterfinal', table: '', time: '', venueId: null, status: 'notScheduled', score: '' },
      { id: 'tm_4', playerIds: ['player-8', 'player-9'], roundKey: 'quarterfinal', table: 'Table 4', time: '2026-10-11T18:30:00', venueId: 'venue_london', status: 'awaitingScore', score: '' },
      { id: 'tm_5', playerIds: ['player-10', 'player-4'], roundKey: 'semifinal', table: 'Table 6', time: '2026-10-12T20:00:00', venueId: 'venue_manchester', status: 'scheduled', score: '' },
    ],
    venueIds: ['venue_london', 'venue_manchester', 'venue_birmingham', 'venue_leeds'],
  },
};

const clone = (value) => typeof structuredClone === 'function'
  ? structuredClone(value)
  : JSON.parse(JSON.stringify(value));
const latency = () => new Promise((resolve) => setTimeout(resolve, 100));
const normalizeVenue = (venue, extra = {}) => {
  const tableCount = Number(venue.tableCount ?? venue.tables ?? 0);
  const validLat = Number.isFinite(Number(venue.lat)) && venue.lat !== null && venue.lat !== '' && Number(venue.lat) >= -90 && Number(venue.lat) <= 90;
  const validLng = Number.isFinite(Number(venue.lng)) && venue.lng !== null && venue.lng !== '' && Number(venue.lng) >= -180 && Number(venue.lng) <= 180;
  return { ...venue, ...extra, tableCount, tables: tableCount, lat: validLat ? Number(venue.lat) : null, lng: validLng ? Number(venue.lng) : null };
};
const venueStorageKey = 'cuearena-organizer-venues';
const organizerAgreementsStorageKey = 'cuearena-organizer-agreements';
const demoOrganizerAgreement = {
  title: 'Demo Tournament Agreement',
  description: 'Sample terms for the tournament preview. Replace this text with the organizer’s final agreement before registration opens.',
  content: [
    '<h3>1. Registration</h3>',
    '<p>Provide accurate player and contact details. Sending a join request does not reserve a place. The organizer reviews each request and confirms entry after approval and payment.</p>',
    '<h3>2. Entry fee and payment</h3>',
    '<p>The entry fee is the amount shown in the tournament summary. If your request is approved, the organizer will send you a payment link and payment deadline. Your place is confirmed after payment is received.</p>',
    '<h3>3. Tournament rules and conduct</h3>',
    '<p>Follow the tournament rules and instructions shared by the organizer and match officials. Treat opponents, staff, and other attendees respectfully. Report disputes or access needs to the organizer as soon as possible.</p>',
    '<h3>4. Schedule and attendance</h3>',
    '<p>Check the published schedule and venue details before the event. Arrive in time for your matches. The organizer will send schedule changes to the contact details provided during registration.</p>',
    '<h3>5. Withdrawals and refunds</h3>',
    '<p>Contact the organizer promptly if you need to withdraw. Entry fees follow the tournament’s published refund rules and applicable law.</p>',
    '<h3>6. Player information</h3>',
    '<p>Your name and display name may be visible to other players and organizers. Your email address and phone number are used for registration confirmations and tournament updates.</p>',
  ].join(''),
  required: true,
};
const normalizeOrganizerAgreements = (agreement = {}) => ({
  title: String(agreement.title || '').slice(0, 100),
  description: String(agreement.description || '').slice(0, 500),
  content: String(agreement.content || '').slice(0, 20000),
  required: agreement.required !== false,
});
const readStoredOrganizerAgreements = () => {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.localStorage.getItem(organizerAgreementsStorageKey);
    if (!stored) return null;
    const agreement = JSON.parse(stored);
    return agreement && typeof agreement === 'object' ? normalizeOrganizerAgreements(agreement) : null;
  } catch {
    return null;
  }
};
const storedOrganizerAgreement = readStoredOrganizerAgreements();
let organizerAgreements = storedOrganizerAgreement?.content.trim()
  ? storedOrganizerAgreement
  : demoOrganizerAgreement;
const readStoredVenues = () => {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.localStorage.getItem(venueStorageKey);
    if (!stored) return null;
    const venues = JSON.parse(stored);
    return Array.isArray(venues) ? venues.filter((venue) => venue && typeof venue.id === 'string').map((venue) => normalizeVenue(venue)) : null;
  } catch {
    return null;
  }
};
const persistVenues = () => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(venueStorageKey, JSON.stringify(organizerMockData.venues));
  } catch {
    // Mock venue updates remain available in memory if browser storage is unavailable.
  }
};
const reconcileVenueReferences = () => {
  const venueIds = new Set(organizerMockData.venues.map((venue) => venue.id));
  const clearMissingMatchVenue = (match) => {
    if (match.venueId && !venueIds.has(match.venueId)) match.venueId = null;
  };
  organizerMockData.matches.forEach(clearMissingMatchVenue);
  organizerMockData.tournament.matches.forEach(clearMissingMatchVenue);
  organizerMockData.tournament.venueIds = organizerMockData.tournament.venueIds.filter((id) => venueIds.has(id));
  Object.values(organizerMockData.tournamentDetails || {}).forEach((detail) => {
    if (Array.isArray(detail.venueIds)) detail.venueIds = detail.venueIds.filter((id) => venueIds.has(id));
    if (detail.venueId && !venueIds.has(detail.venueId)) detail.venueId = null;
    if (detail.venue?.name && !organizerMockData.venues.some((venue) => venue.name === detail.venue.name)) detail.venue = null;
    detail.matchManagement?.matches?.forEach(clearMissingMatchVenue);
  });
};
const storedVenues = readStoredVenues();
if (storedVenues) {
  organizerMockData.venues = storedVenues;
  organizerMockData.defaultVenueId = storedVenues.find((venue) => venue.isDefault)?.id || storedVenues[0]?.id || null;
}
reconcileVenueReferences();

export const organizerMockApi = {
  getInitialData() { return clone(organizerMockData); },
  getInitialAgreements() { return clone(organizerAgreements); },
  async load() { await latency(); return clone(organizerMockData); },
  async loadAgreements() { await latency(); return clone(organizerAgreements); },
  async saveAgreements(agreement) {
    await latency();
    organizerAgreements = normalizeOrganizerAgreements(agreement);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(organizerAgreementsStorageKey, JSON.stringify(organizerAgreements));
      } catch {
        // Mock agreement changes remain available in memory if browser storage is unavailable.
      }
    }
    return clone(organizerAgreements);
  },
  async updateRequest(id, changes) {
    await latency();
    const request = organizerMockData.joinRequests.find((item) => item.id === id);
    if (!request) return null;
    if (typeof changes === 'string') {
      if (['pending', 'approved', 'rejected'].includes(changes)) request.approvalStatus = changes;
      else if (changes === 'awaitingPayment') request.paymentStatus = 'awaiting_payment';
      else if (changes === 'paymentSent') request.paymentStatus = 'payment_sent';
    } else {
      if (changes.approvalStatus) request.approvalStatus = changes.approvalStatus;
      if (changes.paymentStatus) request.paymentStatus = changes.paymentStatus;
    }
    request.status = request.approvalStatus === 'approved' || request.approvalStatus === 'rejected' ? request.approvalStatus : request.paymentStatus === 'payment_sent' ? 'paymentSent' : request.paymentStatus === 'awaiting_payment' ? 'awaitingPayment' : 'pending';
    return clone(request);
  },
  async setDefaultVenue(id) { await latency(); organizerMockData.defaultVenueId = id; organizerMockData.venues.forEach((venue) => { venue.isDefault = venue.id === id; }); persistVenues(); return id; },
  async updateMatch(match) {
    await latency();
    const index = organizerMockData.matches.findIndex((item) => item.id === match.id);
    if (index < 0) return null;
    organizerMockData.matches.splice(index, 1, clone(match));
    return clone(match);
  },
  async updateMatchSchedule(matchId, payload) {
    await latency();
    const venue = organizerMockData.venues.find((item) => String(item.id) === String(payload.venue_id));
    const scheduledAt = String(payload.scheduled_at || '');
    const tableNumber = String(payload.table_number || '');
    if (!venue || !scheduledAt || !tableNumber) throw new Error('A venue, table, and scheduled start time are required.');
    const tableCount = Number(venue.table_count ?? venue.tableCount ?? venue.tables ?? 0);
    if (!Number.isInteger(Number(tableNumber)) || Number(tableNumber) < 1 || Number(tableNumber) > tableCount) {
      throw new Error('Select a table within the venue capacity.');
    }
    const [date = '', timeValue = ''] = scheduledAt.split(/[T ]/);
    let updatedMatch = null;
    const replace = (matches = []) => matches.map((match) => {
      if (String(match.id) !== String(matchId)) return match;
      updatedMatch = {
        ...match,
        venueId: venue.id,
        venue_id: venue.id,
        venue: { id: String(venue.id), name: venue.name, city: venue.city || '' },
        table: tableNumber,
        table_number: tableNumber,
        scheduledAt,
        scheduled_at: scheduledAt,
        dateTime: scheduledAt,
        date,
        time: timeValue.slice(0, 5),
        status: 'ready',
        apiStatus: 'ready',
        scheduleState: 'scheduled',
        schedule_state: 'scheduled',
      };
      return updatedMatch;
    });
    organizerMockData.matches = replace(organizerMockData.matches);
    organizerMockData.tournament.matches = replace(organizerMockData.tournament.matches);
    Object.values(organizerMockData.tournamentDetails).forEach((detail) => {
      if (Array.isArray(detail.matchManagement?.matches)) {
        detail.matchManagement.matches = replace(detail.matchManagement.matches);
      }
    });
    if (!updatedMatch) throw new Error('Match not found.');
    return clone(updatedMatch);
  },
  async setTournamentStatus(id, status) { await latency(); organizerMockData.tournamentStatus[id] = status; return status; },
  async deleteTournament(id) {
    await latency();
    const index = organizerMockData.organizerTournaments.findIndex((item) => String(item.id) === String(id));
    if (index < 0) return null;
    organizerMockData.organizerTournaments.splice(index, 1);
    delete organizerMockData.tournamentStatus[id];
    return { deletedTournamentId: id };
  },
  async deleteLeague(id) {
    await latency();
    const index = organizerMockData.leagues.findIndex((item) => String(item.id) === String(id));
    if (index < 0) return null;
    organizerMockData.leagues.splice(index, 1);
    delete organizerMockData.leagueManagement[id];
    return { deletedLeagueId: id };
  },
  async addVenue(venue) { await latency(); organizerMockData.venues.unshift(normalizeVenue(venue, { id: `venue_${Date.now()}`, competitionCount: 0, active: true, isDefault: false })); persistVenues(); return clone(organizerMockData.venues); },
  async updateVenue(venue) {
    await latency();
    const index = organizerMockData.venues.findIndex((item) => item.id === venue.id);
    if (index < 0) return null;
    organizerMockData.venues.splice(index, 1, normalizeVenue({ ...organizerMockData.venues[index], ...venue }, { isDefault: organizerMockData.venues[index].isDefault }));
    persistVenues();
    return clone(organizerMockData.venues);
  },
  async deleteVenue(id) {
    await latency();
    const index = organizerMockData.venues.findIndex((item) => item.id === id);
    if (index < 0) return null;

    const [deletedVenue] = organizerMockData.venues.splice(index, 1);
    const wasDefault = organizerMockData.defaultVenueId === id || deletedVenue.isDefault;
    if (wasDefault) organizerMockData.defaultVenueId = organizerMockData.venues[0]?.id || null;
    organizerMockData.venues.forEach((venue) => { venue.isDefault = venue.id === organizerMockData.defaultVenueId; });
    reconcileVenueReferences();

    persistVenues();
    return clone({
      venues: organizerMockData.venues,
      defaultVenueId: organizerMockData.defaultVenueId,
      tournamentVenueIds: organizerMockData.tournament.venueIds,
      matches: organizerMockData.matches,
      tournamentMatches: organizerMockData.tournament.matches,
      tournamentDetails: organizerMockData.tournamentDetails,
    });
  },
  async updateTournamentMatches(matches) { await latency(); organizerMockData.tournament.matches = clone(matches); return clone(matches); },
  async updateTournamentMatchManagement(id, matches) {
    await latency();
    const detail = organizerMockData.tournamentDetails?.[id] || (organizerMockData.tournamentDetails[id] = {});
    const matchManagement = detail.matchManagement || (detail.matchManagement = { matches: [] });
    matchManagement.matches = clone(matches);
    return clone(matchManagement.matches);
  },
  async updateRegistrations(registrations) { await latency(); organizerMockData.tournament.registrations = clone(registrations); return clone(registrations); },
  async updateTournamentSeedingPlayers(id, players) {
    await latency();
    const detail = organizerMockData.tournamentDetails?.[id];
    if (!detail?.seedingPlayers) return null;
    detail.seedingPlayers = clone(players);
    return clone(detail.seedingPlayers);
  },
};

export { playerList, tournamentFixtures, leagueMockItems };
