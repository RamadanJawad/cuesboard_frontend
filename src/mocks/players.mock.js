import { tournamentFixtures } from './tournaments.mock.js';

const portrait = {
  carter: '/images/player-placeholder.svg',
  mitchell: '/images/european-8ball-cover.png',
};

export const playerStats = {
  totalPlayers: 12480,
  countries: 78,
  activeInLeagues: 1240,
  cueArenaRanked: 3560,
};

const jamesCarterProfile = {
  id: 'player_001', name: 'James Carter', image: portrait.carter, imagePosition: '78% 39%', heroImage: '/images/background.png',
  country: 'England', countryCode: 'england', city: 'London', age: 28, playingHand: 'Right', verified: true, membershipLevel: 'PRO',
  playingStatus: 'professional', birthDate: '', gender: 'male', coverImage: '/images/european-8ball-cover.png',
  activeInLeague: true, lastActiveDays: 0, profileRoute: '/players/player_001',
  socialLinks: { website: '', instagram: '', facebook: '', youtube: '' },
  quote: 'Discipline today. A better tomorrow.', disciplines: ['Blackball', '8-Ball'], internationalRank: 18, internationalRankChange: 5,
  rankingOrganization: 'World Pool Association (WPA)', rankingDiscipline: 'Blackball', cueArenaRank: 7, cueArenaRankChange: -1,
  wins: 148, losses: 89, club: 'London Pool Club', clubId: 'club_001',
  bio: 'James Carter is a professional cue-sports player from London, England, known for his composed style and tactical intelligence. Competing in Blackball and 8-Ball, he has earned respect on the international circuit and continues to pursue titles while helping grow the sport in the UK and beyond.',
  stats: { winRate: '62.4%', averageFrames: '12.3' },
  achievements: [
    { title: 'World Champion 2023', event: 'World Blackball Championship', medal: 'gold' },
    { title: 'European Open Winner 2022', event: 'European Open', medal: 'silver' },
    { title: 'UK Open Winner 2021', event: 'UK Open', medal: 'bronze' },
    { title: 'Masters Cup Champion 2020', event: 'Masters Cup', medal: 'star' },
  ],
  recentMatches: [
    { id: 'm1', date: '2026-10-12', competition: 'World Blackball Championship', stage: 'Last 32', opponent: 'Ryan Mitchell', country: 'England', countryCode: 'england', score: '7 - 4', result: 'W' },
    { id: 'm2', date: '2026-10-08', competition: 'European Open', stage: 'Quarter Final', opponent: 'Marco Silva', country: 'Wales', countryCode: 'wales', score: '7 - 5', result: 'W' },
    { id: 'm3', date: '2026-10-05', competition: 'UK Open', stage: 'Round of 16', opponent: 'Liam Hughes', country: 'England', countryCode: 'england', score: '4 - 7', result: 'L' },
    { id: 'm4', date: '2026-10-02', competition: 'Pro Series', stage: 'Semi Final', opponent: 'Sam Walker', country: 'England', countryCode: 'england', score: '7 - 3', result: 'W' },
    { id: 'm5', date: '2026-09-28', competition: 'Masters Cup', stage: 'Quarter Final', opponent: 'Oliver Grant', country: 'England', countryCode: 'england', score: '6 - 2', result: 'W' },
    { id: 'm6', date: '2026-09-21', competition: 'European Open', stage: 'Round of 32', opponent: 'Chris McLeod', country: 'Scotland', countryCode: 'scotland', score: '3 - 7', result: 'L' },
    { id: 'm7', date: '2026-09-14', competition: 'UK Open', stage: 'Round of 64', opponent: 'Daniel Price', country: 'England', countryCode: 'england', score: '7 - 1', result: 'W' },
    { id: 'm8', date: '2026-09-07', competition: 'Pro Series', stage: 'Round of 16', opponent: 'Mark Allen', country: 'Northern Ireland', countryCode: 'northern-ireland', score: '5 - 7', result: 'L' },
  ],
  tournaments: [
    { id: 'tournament_009', name: 'World Blackball Championship', image: '/images/background.png' },
    { id: 'tournament_002', name: 'European Open', image: '/images/european-8ball-cover.png' },
    { id: 'tournament_010', name: 'UK Open', image: '/images/background.png' },
    { id: 'tournament_008', name: 'Masters Cup', image: '/images/background.png' },
    { id: 'tournament_005', name: 'Pro Series Finals', image: '/images/european-8ball-cover.png' },
    { id: 'tournament_008', name: 'Mosconi Cup Qualifier', image: '/images/background.png' },
    { id: 'tournament_001', name: 'City Grand Prix', image: '/images/background.png' },
    { id: 'tournament_006', name: 'Classic 8-Ball Open', image: '/images/european-8ball-cover.png' },
  ],
  leagues: [
    { id: 'league_002', name: 'UK Blackball League', image: '/images/background.png' },
    { id: 'league_001', name: 'London Cue League', image: '/images/european-8ball-cover.png' },
    { id: 'league_003', name: 'Premier 8-Ball League', image: '/images/background.png' },
    { id: 'league_004', name: 'National Blackball Series', image: '/images/background.png' },
    { id: 'league_005', name: 'Pro Players Circuit League', image: '/images/european-8ball-cover.png' },
    { id: 'league_006', name: 'CueBoard Champions League', image: '/images/background.png' },
    { id: 'league_007', name: 'Elite Pool League', image: '/images/background.png' },
    { id: 'league_008', name: 'England Masters League', image: '/images/european-8ball-cover.png' },
  ],
  rankingResults: [
    { id: 'r1', name: 'World Blackball Championship', year: '2024', type: 'tournament', rank: 2 },
    { id: 'r2', name: 'European Open', year: '2023', type: 'tournament', rank: 1 },
    { id: 'r3', name: 'UK Blackball League', year: '2023 / 2024', type: 'league', rank: 3 },
    { id: 'r4', name: 'London Cue League', year: '2022 / 2023', type: 'league', rank: 1 },
    { id: 'r5', name: 'Masters Cup', year: '2022', type: 'tournament', rank: 4 },
    { id: 'r6', name: 'Premier 8-Ball League', year: '2021 / 2022', type: 'league', rank: 2 },
  ],
};

const danielBrooksProfile = {
  id: 'player-5', name: 'Daniel Brooks', image: portrait.carter, imagePosition: '78% 36%',
  heroImage: portrait.carter, coverImage: '/images/european-8ball-cover.png',
  country: 'England', countryCode: 'england', city: 'Birmingham', age: 31, playingHand: 'Right',
  playingStatus: 'professional', birthDate: '1995-04-14', gender: 'male',
  verified: true, membershipLevel: 'PRO', quote: '', disciplines: ['Blackball', '8-Ball'],
  internationalRank: 12, internationalRankChange: 0, rankingOrganization: 'World Pool Association (WPA)',
  rankingDiscipline: 'Blackball', cueArenaRank: 5, cueArenaRankChange: 0,
  activeInLeague: true, lastActiveDays: 4, profileRoute: '/players/player-5',
  wins: 0, losses: 0, club: '', clubId: null,
  bio: 'Professional pool player from Birmingham. Competing in international tournaments and passionate about growing the sport.',
  socialLinks: { website: '', instagram: '', facebook: '', youtube: '' },
  stats: { winRate: '—', averageFrames: '—' }, achievements: [], recentMatches: [],
  tournaments: [], leagues: [], rankingResults: [],
};

const emptySocialLinks = { website: '', instagram: '', facebook: '', youtube: '' };

function createMockPlayerProfile(profile) {
  const coverImage = profile.coverImage || profile.heroImage || portrait.carter;
  return {
    age: null,
    playingHand: '',
    playingStatus: 'professional',
    birthDate: '',
    verified: false,
    membershipLevel: 'PRO',
    quote: '',
    disciplines: ['Blackball', '8-Ball'],
    internationalRankChange: 0,
    rankingOrganization: 'World Pool Association (WPA)',
    rankingDiscipline: 'Blackball',
    cueArenaRankChange: 0,
    wins: 0,
    losses: 0,
    club: '',
    clubId: null,
    stats: { winRate: '—', averageFrames: '—' },
    achievements: [],
    recentMatches: [],
    tournaments: [],
    leagues: [],
    rankingResults: [],
    ...profile,
    heroImage: profile.heroImage || coverImage,
    coverImage,
    socialLinks: { ...emptySocialLinks, ...profile.socialLinks },
    profileRoute: profile.profileRoute || `/players/${profile.id}`,
  };
}

const canonicalPlayers = [
  jamesCarterProfile,
  createMockPlayerProfile({
    id: 'player-2', name: 'Ryan Mitchell', image: portrait.mitchell, imagePosition: '77% 44%',
    heroImage: '/images/background.png', coverImage: '/images/european-8ball-cover.png',
    country: 'Scotland', countryCode: 'scotland', city: 'Glasgow', age: 27, playingHand: 'Right', gender: 'male',
    quote: 'Stay composed. Play the right shot.', wins: 86, losses: 34, club: 'Glasgow Cue Club', clubId: 'club_002',
    stats: { winRate: '71.7%', averageFrames: '10.6' },
    internationalRank: 2, cueArenaRank: 2, activeInLeague: true, lastActiveDays: 1,
    bio: 'Ryan Mitchell is a competitive cue-sports player from Glasgow who focuses on shot selection and match discipline.',
    achievements: [
      { title: 'Scottish Open Finalist 2025', event: 'Scottish Open', medal: 'silver' },
      { title: 'Glasgow Masters Winner 2024', event: 'Glasgow Masters', medal: 'gold' },
      { title: 'Clyde Cup Champion 2023', event: 'Clyde Cup', medal: 'star' },
    ],
    recentMatches: [
      { id: 'ryan-match-1', date: '2026-10-12', competition: 'Scottish Open', stage: 'Quarter Final', opponent: 'Oliver Grant', country: 'England', countryCode: 'england', score: '7 - 5', result: 'W' },
      { id: 'ryan-match-2', date: '2026-10-08', competition: 'Glasgow Masters', stage: 'Last 16', opponent: 'Daniel Brooks', country: 'England', countryCode: 'england', score: '6 - 3', result: 'W' },
      { id: 'ryan-match-3', date: '2026-10-04', competition: 'Clyde Cup', stage: 'Semi Final', opponent: 'James Carter', country: 'England', countryCode: 'england', score: '4 - 6', result: 'L' },
      { id: 'ryan-match-4', date: '2026-09-29', competition: 'Scottish Open', stage: 'Round of 32', opponent: 'Sam Walker', country: 'England', countryCode: 'england', score: '7 - 2', result: 'W' },
    ],
    tournaments: [
      { id: 'tournament_009', name: 'Scottish Open', image: '/images/background.png' },
      { id: 'tournament_002', name: 'European Open', image: '/images/european-8ball-cover.png' },
      { id: 'tournament_010', name: 'Clyde Cup', image: '/images/background.png' },
    ],
    leagues: [
      { id: 'league_002', name: 'Scottish Blackball League', image: '/images/background.png' },
      { id: 'league_001', name: 'Glasgow Cue League', image: '/images/european-8ball-cover.png' },
    ],
    rankingResults: [
      { id: 'ryan-rank-1', name: 'Scottish Open', year: '2025', type: 'tournament', rank: 2 },
      { id: 'ryan-rank-2', name: 'Glasgow Masters', year: '2024', type: 'tournament', rank: 1 },
      { id: 'ryan-rank-3', name: 'Scottish Blackball League', year: '2024 / 2025', type: 'league', rank: 3 },
    ],
  }),
  createMockPlayerProfile({
    id: 'player-3', name: 'Sam Walker', image: portrait.carter, imagePosition: '72% 46%',
    heroImage: '/images/european-8ball-cover.png', coverImage: '/images/background.png',
    country: 'England', countryCode: 'england', city: 'Manchester', gender: 'male',
    internationalRank: 3, cueArenaRank: 3, activeInLeague: true, lastActiveDays: 2,
    bio: 'Sam Walker competes in 8-Ball and Blackball, with a steady approach to tactical matches and league play.',
  }),
  createMockPlayerProfile({
    id: 'player-4', name: 'Liam Hughes', image: portrait.mitchell, imagePosition: '73% 42%',
    heroImage: '/images/background.png', coverImage: '/images/european-8ball-cover.png',
    country: 'Wales', countryCode: 'wales', city: 'Cardiff', gender: 'male',
    internationalRank: 4, cueArenaRank: 4, activeInLeague: true, lastActiveDays: 3,
    bio: 'Liam Hughes represents Wales in cue-sports competition and plays both Blackball and 8-Ball.',
  }),
  danielBrooksProfile,
  createMockPlayerProfile({
    id: 'player-6', name: 'Matthew Collins', image: portrait.mitchell, imagePosition: '76% 39%',
    heroImage: '/images/european-8ball-cover.png', coverImage: '/images/background.png',
    country: 'Ireland', countryCode: 'ie', city: 'Dublin', gender: 'male',
    internationalRank: 6, cueArenaRank: 6, activeInLeague: true, lastActiveDays: 5,
    bio: 'Matthew Collins is an Ireland-based pool player who enjoys competitive 8-Ball and Blackball events.',
  }),
  createMockPlayerProfile({
    id: 'player-7', name: 'Chris Taylor', image: portrait.carter, imagePosition: '70% 38%',
    heroImage: '/images/background.png', coverImage: '/images/european-8ball-cover.png',
    country: 'England', countryCode: 'england', city: 'Bristol', gender: 'male',
    internationalRank: 7, cueArenaRank: 7, activeInLeague: false, lastActiveDays: 12,
    bio: 'Chris Taylor plays Blackball and 8-Ball and has built his ranking through regular competition.',
  }),
  createMockPlayerProfile({
    id: 'player-8', name: 'Nathan Clark', image: portrait.mitchell, imagePosition: '79% 46%',
    heroImage: '/images/background.png', coverImage: '/images/background.png',
    country: 'England', countryCode: 'england', city: 'Liverpool', gender: 'male',
    internationalRank: 8, cueArenaRank: 8, activeInLeague: true, lastActiveDays: 7,
    bio: 'Nathan Clark is a competitive pool player who prefers measured safety play and patient frame building.',
  }),
  createMockPlayerProfile({
    id: 'player-9', name: 'Oliver Grant', image: portrait.carter, imagePosition: '86% 34%',
    heroImage: '/images/european-8ball-cover.png', coverImage: '/images/background.png',
    country: 'England', countryCode: 'england', city: 'Leicester', gender: 'male',
    internationalRank: 9, cueArenaRank: 9, activeInLeague: false, lastActiveDays: 15,
    bio: 'Oliver Grant competes in pool events across England and enjoys the strategic side of Blackball.',
  }),
  createMockPlayerProfile({
    id: 'player-10', name: 'Marcus Bell', image: portrait.mitchell, imagePosition: '68% 41%',
    heroImage: '/images/background.png', coverImage: '/images/european-8ball-cover.png',
    country: 'Scotland', countryCode: 'scotland', city: 'Aberdeen', gender: 'male',
    internationalRank: 10, cueArenaRank: 10, activeInLeague: true, lastActiveDays: 9,
    bio: 'Marcus Bell is a Scottish cue-sports player who competes in both 8-Ball and Blackball.',
  }),
];

export const playerList = canonicalPlayers;
const playersById = new Map(canonicalPlayers.map((player) => [player.id, player]));
const mockLoggedInPlayerId = jamesCarterProfile.id;

function currentProfile(id) {
  return playersById.get(id) || null;
}

export const playersMockApi = {
  async list() {
    return canonicalPlayers.map((player) => structuredClone(player));
  },
  async stats() {
    return { ...playerStats };
  },
  async getById(id) {
    const profile = currentProfile(id);
    return profile ? structuredClone(profile) : null;
  },
  async getDashboard(id) {
    const profile = currentProfile(id);
    if (!profile) return null;

    const tournamentRows = ['tournament_001', 'tournament_002', 'tournament_010', 'tournament_011', 'tournament_012']
      .map((tournamentId) => tournamentFixtures.find((item) => item.id === tournamentId))
      .filter(Boolean)
      .map((item) => ({
        id: item.id,
        name: item.title,
        type: 'tournament',
        date: item.startAt,
        location: item.location,
        players: item.joinedPlayers,
        image: item.cover,
        status: item.id === 'tournament_010' ? 'invited' : 'registered',
      }));
    const leagueRows = profile.leagues.slice(0, 3).map((item) => ({
      id: item.id,
      name: item.name,
      type: 'league',
      date: null,
      location: null,
      players: null,
      image: item.image,
      status: 'registered',
    }));
    const matchRows = profile.recentMatches.slice(0, 4).map((match) => ({
      ...match,
      image: playerList.find((player) => player.name === match.opponent)?.image || portrait.mitchell,
    }));

    return {
      player: structuredClone(profile),
      rankings: {
        international: { rank: profile.internationalRank, change: profile.internationalRankChange },
        cueArena: { rank: profile.cueArenaRank, change: profile.cueArenaRankChange },
      },
      stats: {
        joinedTournaments: 12,
        activeLeagues: 5,
        pendingJoinRequests: 3,
        upcomingMatches: 4,
        wins: profile.wins,
        recentForm: matchRows.map((match) => match.result),
      },
      joinRequests: [
        { id: 'request_001', competitionId: 'tournament_001', name: 'Cairo Open 2025', type: 'tournament', fee: '£25', status: 'pending', image: '/images/background.png' },
        { id: 'request_002', competitionId: 'league_002', name: 'UK Blackball League', type: 'league', fee: '£40', status: 'awaitingPayment', image: '/images/european-8ball-cover.png' },
        { id: 'request_003', competitionId: 'organizer_spring_classic', name: 'Spring Classic', type: 'tournament', fee: '£25', status: 'approved', image: '/images/background.png' },
        { id: 'request_004', competitionId: 'tournament_002', name: 'Summer Series', type: 'tournament', fee: '£30', status: 'awaitingPayment', image: '/images/background.png' },
      ],
      upcomingCompetitions: [...tournamentRows, ...leagueRows],
      recentMatches: matchRows,
    };
  },
  async getCurrentDashboard() {
    return this.getDashboard(mockLoggedInPlayerId);
  },
  async updateProfile(id, changes) {
    const profile = currentProfile(id);
    if (!profile) return null;
    const updated = { ...profile, ...structuredClone(changes), socialLinks: { ...profile.socialLinks, ...changes.socialLinks } };
    if (updated.birthDate) {
      const birth = new Date(`${updated.birthDate}T00:00:00`);
      const today = new Date();
      updated.age = today.getFullYear() - birth.getFullYear() - (today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate()) ? 1 : 0);
    }
    const playerIndex = canonicalPlayers.findIndex((player) => player.id === id);
    if (playerIndex !== -1) canonicalPlayers[playerIndex] = updated;
    playersById.set(id, updated);
    return structuredClone(updated);
  },
};
