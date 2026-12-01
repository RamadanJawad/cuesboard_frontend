// tournamentId links each live event to the canonical tournament record used
// by tournamentDetail store / tournamentsService.getById(). Live-only events
// that have no corresponding tournament record omit the field (undefined).
export const liveTournamentFixtures = [
  { id: 'live_001', tournamentId: 'tournament_001', name: 'CP Silver Knockout \u00a315', dates: 'Sep 6, 2026 \u2013 Sep 21, 2026', players: 16, city: 'London, United Kingdom', country: 'gb', game: 'Blackball', organizer: 'Corner Pocket Sport Club', orgCode: 'CP', image: '/images/background.png', art: 'CP SILVER', sub: 'KNOCKOUT' },
  { id: 'live_002', tournamentId: 'tournament_001', name: 'CP Silver Knockout \u00a315', dates: 'Sep 6, 2026 \u2013 Sep 21, 2026', players: 16, city: 'London, United Kingdom', country: 'gb', game: 'Blackball', organizer: 'Corner Pocket Sport Club', orgCode: 'CP', image: '/images/background.png', art: 'CP SILVER', sub: 'KNOCKOUT' },
  { id: 'live_003', tournamentId: 'tournament_002', name: 'CP Golden Knockout \u00a325', dates: 'Sep 6, 2026 \u2013 Sep 21, 2026', players: 16, city: 'London, United Kingdom', country: 'gb', game: 'Blackball', organizer: 'Corner Pocket Sport Club', orgCode: 'CP', image: '/images/background.png', art: 'GOLDEN', sub: 'KNOCKOUT' },
  { id: 'live_004', name: "St Helen's Wednesday Pool League Division 2 Top 4 Knockout", dates: 'Sep 9, 2026 \u2013 Sep 24, 2026', players: 4, city: 'St Helens, United Kingdom', country: 'gb', game: 'Blackball', organizer: 'Optimum Pool Promotions', orgCode: 'OP', image: '/images/european-8ball-cover.png', art: "ST. HELEN'S", sub: 'POOL LEAGUE' },
  { id: 'live_005', tournamentId: 'tournament_001', name: 'U17 Junior Knockout \u00a310', dates: 'Sep 13, 2026 \u2013 Sep 21, 2026', players: 10, city: 'London, United Kingdom', country: 'gb', game: 'Blackball', organizer: 'Corner Pocket Sport Club', orgCode: 'CP', image: '/images/background.png', art: 'U17 JUNIOR', sub: 'KNOCKOUT' },
  { id: 'live_006', tournamentId: 'tournament_003', name: 'Poll test \u2013 player busy', dates: 'Sep 15, 2026 \u2013 Sep 17, 2026', players: 8, city: 'Berlin, Germany', country: 'de', game: '10-Ball', organizer: 'Cuescore Presentation', orgCode: 'CS', image: '/images/background.png', art: 'CueBoard', sub: 'PLAYER TEST' },
  { id: 'live_007', tournamentId: 'tournament_004', name: 'Agawan ng Mezz CP-13 (WTM)', dates: 'Sep 15, 2026 \u2013 Sep 17, 2026', players: 32, city: 'Manila, Philippines', country: 'ph', game: '9-Ball', organizer: 'Power Break Billiard Hall', orgCode: 'PB', image: '/images/background.png', art: 'AGAWAN', sub: 'NG MEZZ CUP' },
  { id: 'live_008', name: 'Swiss Silver', dates: 'Sep 15, 2026 \u2013 Sep 20, 2026', players: 8, city: 'Zurich, Switzerland', country: 'ch', game: 'Blackball', organizer: 'Isle of Man 8ball', orgCode: 'IM', image: '/images/european-8ball-cover.png', art: 'SWISS', sub: 'SILVER' },
  { id: 'live_009', name: 'Swiss Gold', dates: 'Sep 15, 2026 \u2013 Sep 20, 2026', players: 8, city: 'Zurich, Switzerland', country: 'ch', game: 'Blackball', organizer: 'Isle of Man 8ball', orgCode: 'IM', image: '/images/european-8ball-cover.png', art: 'SWISS', sub: 'GOLD' },
  { id: 'live_010', tournamentId: 'tournament_007', name: 'Batumi Open', dates: 'Sep 16, 2026 \u2013 Sep 19, 2026', players: 24, city: 'Batumi, Georgia', country: 'ge', game: '9-Ball', organizer: 'Black Sea Billiards', orgCode: 'BS', image: '/images/background.png', art: 'BATUMI OPEN', sub: 'POOL 9-BALL' },
  { id: 'live_011', tournamentId: 'tournament_001', name: 'Cairo Masters Open', dates: 'Sep 18, 2026 \u2013 Sep 22, 2026', players: 32, city: 'Cairo, Egypt', country: 'eg', game: '10-Ball', organizer: 'CueBoard Egypt', orgCode: 'CA', image: '/images/cairo-championship-cover.png', art: 'CAIRO', sub: 'MASTERS OPEN' },
  { id: 'live_012', tournamentId: 'tournament_003', name: 'European Eight Ball Classic', dates: 'Sep 20, 2026 \u2013 Sep 25, 2026', players: 64, city: 'Prague, Czechia', country: 'cz', game: '8-Ball', organizer: 'European Pool Tour', orgCode: 'EP', image: '/images/european-8ball-cover.png', art: 'EUROPEAN', sub: '8-BALL CLASSIC' },
];

// Match-only fields stay in the mock layer so views do not invent API shapes.
export const liveMatchDetails = {
  live_001: {
    round: 'Round of 16',
    table: 'Table 3',
    race: 'Race to 7',
    format: 'Best of 13 (Race to 7)',
    startedAt: 'Sep 6, 2026, 7:30 PM',
    matchTime: '01:24:36',
    breakPlayer: 'Chris Melling',
    players: [
      { name: 'Chris Melling', country: 'england', countryName: 'England', score: 5, ranking: '#5 World Ranking', nickname: 'The Magician', image: '/images/european-8ball-cover.png' },
      { name: 'Gareth Potts', country: 'wales', countryName: 'Wales', score: 3, ranking: '#12 World Ranking', nickname: 'The Welsh Potting Machine', image: '/images/background.png' },
    ],
    referee: { name: 'Mark Wilson', country: 'england', countryName: 'England' },
    tableInfo: { name: 'Table 3', model: 'Rasson Apollo 9ft' },
    venue: { name: 'Corner Pocket Sport Club', city: 'London, United Kingdom' },
    stream: { available: true, provider: 'YouTube', label: 'YouTube / Event channel supported', url: '#' },
    stats: [
      { label: 'Racks Won', playerOne: '5', playerTwo: '3' },
      { label: 'Pot Success', playerOne: '78%', playerTwo: '72%' },
      { label: 'Safety Success', playerOne: '64%', playerTwo: '58%' },
      { label: 'Breaks & Runs', playerOne: '2', playerTwo: '1' },
      { label: 'Highest Break', playerOne: '0', playerTwo: '0' },
      { label: 'Avg. Shot Time', playerOne: '12:34', playerTwo: '14:21' },
    ],
    racks: [
      { rack: 1, winner: 'Chris Melling' }, { rack: 2, winner: 'Gareth Potts' },
      { rack: 3, winner: 'Chris Melling' }, { rack: 4, winner: 'Chris Melling' },
      { rack: 5, winner: 'Gareth Potts' }, { rack: 6, winner: 'Chris Melling' },
      { rack: 7, winner: 'Gareth Potts' }, { rack: 8, winner: 'Chris Melling' },
      { rack: 9, status: 'in-progress' }, { rack: 10, status: 'upcoming' },
      { rack: 11, status: 'upcoming' }, { rack: 12, status: 'upcoming' }, { rack: 13, status: 'upcoming' },
    ],
    recentEvents: [
      { time: '7:42 PM', text: 'Chris Melling won rack 8', tone: 'win' },
      { time: '7:39 PM', text: 'Gareth Potts made a safety', tone: 'neutral' },
      { time: '7:36 PM', text: 'Chris Melling potted red', tone: 'win' },
      { time: '7:34 PM', text: 'Foul – cue ball in hand (Gareth Potts)', tone: 'foul' },
    ],
  },
  live_002: {
    round: 'Round of 16',
    table: 'Table 3',
    race: 'Race to 7',
    startedAt: 'Sep 6, 2026, 7:30 PM',
    players: [
      { name: 'Chris Melling', country: 'gb', score: 5, ranking: '#5 World Ranking', nickname: 'The Magician' },
      { name: 'Gareth Potts', country: 'gb', score: 3, ranking: '#12 World Ranking', nickname: 'The Welsh Potting Machine' },
    ],
    matchTime: '01:24:36',
  },
};

const MOCK_LATENCY_MS = 150;

function respond(value) {
  return new Promise((resolve) => setTimeout(() => resolve(value), MOCK_LATENCY_MS));
}

function sampleMatchDetails(event) {
  const [startDate] = event.dates.split(' – ');
  const countryName = event.city.split(',').at(-1)?.trim() || event.city;
  const countryCode = event.country === 'gb' ? 'england' : event.country;
  const players = [
    { name: 'Demo Player 01', country: countryCode, countryName, score: 5, ranking: 'Sample ranking', nickname: 'Sample player', image: event.image },
    { name: 'Demo Player 02', country: countryCode, countryName, score: 3, ranking: 'Sample ranking', nickname: 'Sample player', image: event.image },
  ];
  const detail = {
    round: 'Round of 16',
    table: 'Table 1',
    race: 'Race to 7',
    format: 'Best of 13 (Race to 7)',
    startedAt: `${startDate}, 7:30 PM`,
    matchTime: '01:24:36',
    breakPlayer: players[0].name,
    players,
    referee: { name: 'Sample Official', country: countryCode, countryName },
    tableInfo: { name: 'Table 1', model: 'Tournament table' },
    venue: { name: event.organizer, city: event.city },
    stream: { available: false, provider: 'CueBoard', label: 'Sample stream information' },
    stats: [
      { label: 'Racks Won', playerOne: '5', playerTwo: '3' },
      { label: 'Pot Success', playerOne: '78%', playerTwo: '72%' },
      { label: 'Safety Success', playerOne: '64%', playerTwo: '58%' },
      { label: 'Breaks & Runs', playerOne: '2', playerTwo: '1' },
    ],
    racks: [
      { rack: 1, winner: players[0].name }, { rack: 2, winner: players[1].name },
      { rack: 3, winner: players[0].name }, { rack: 4, winner: players[0].name },
      { rack: 5, winner: players[1].name }, { rack: 6, winner: players[0].name },
      { rack: 7, winner: players[1].name }, { rack: 8, winner: players[0].name },
      { rack: 9, status: 'in-progress' }, { rack: 10, status: 'upcoming' },
      { rack: 11, status: 'upcoming' }, { rack: 12, status: 'upcoming' }, { rack: 13, status: 'upcoming' },
    ],
    recentEvents: [
      { time: '7:42 PM', text: `${players[0].name} won rack 8`, tone: 'win' },
      { time: '7:39 PM', text: `${players[1].name} played a safety`, tone: 'neutral' },
      { time: '7:36 PM', text: `${players[0].name} won rack 6`, tone: 'win' },
    ],
  };
  return detail;
}

export const liveMockApi = {
  list(filters = {}) {
    let result = liveTournamentFixtures.map((item) => ({ ...item, isSampleData: true }));
    if (filters.discipline && filters.discipline !== 'All') {
      result = result.filter((item) => item.game === filters.discipline);
    }
    if (filters.query) {
      const q = filters.query.trim().toLowerCase();
      result = result.filter((item) =>
        [item.name, item.city, item.organizer, item.game].some((val) => val.toLowerCase().includes(q))
      );
    }
    if (filters.sort === 'Participants') {
      result.sort((a, b) => b.players - a.players);
    } else if (filters.sort === 'Name') {
      result.sort((a, b) => a.name.localeCompare(b.name));
    }
    return respond(result);
  },
  getById(id) {
    const event = liveTournamentFixtures.find((item) => item.id === id);
    return respond(event ? { ...event, isSampleData: true } : null);
  },
  getMatchById(id) {
    const event = liveTournamentFixtures.find((item) => item.id === id);
    return respond(event ? {
      ...event,
      isSampleData: true,
      match: liveMatchDetails[id] ?? sampleMatchDetails(event),
    } : null);
  },
};
