/**
 * Extended tournament-detail mock data.
 *
 * Seed players are associated per tournament ID. The detail view
 * consumes this through the tournaments service / tournamentDetail store.
 */

/** @type {Record<string, Array<[string, string, string, string, string]>>} */
export const tournamentSeedPlayers = {
  // Legacy Cairo Championship prototype (used by /tournament-details)
  legacy: [
    ['AS', 'Amira Saleh', 'EGY', 'World #3', 'Seed 1'],
    ['EV', 'Elena Varga', 'HUN', 'World #8', 'Seed 2'],
    ['AN', 'Aya Nakamura', 'JPN', 'World #2', 'Seed 3'],
    ['OK', 'Omar Khalil', 'EGY', 'World #15', 'Seed 4'],
  ],
  // tournament_001 — Cairo Open
  tournament_001: [
    ['AS', 'Amira Saleh', 'EGY', 'World #3', 'Seed 1'],
    ['AN', 'Aya Nakamura', 'JPN', 'World #2', 'Seed 2'],
    ['OK', 'Omar Khalil', 'EGY', 'World #15', 'Seed 3'],
    ['NE', 'Nadia El-Sayed', 'EGY', 'World #11', 'Seed 4'],
  ],
  tournament_002: [
    ['MN', 'Marek Nowak', 'POL', 'World #1', 'Seed 1'],
    ['AN', 'Aya Nakamura', 'JPN', 'World #2', 'Seed 2'],
    ['EV', 'Elena Varga', 'HUN', 'World #8', 'Seed 3'],
    ['MS', 'Mikkel Sørensen', 'DEN', 'World #21', 'Seed 4'],
  ],
  tournament_003: [
    ['MN', 'Marek Nowak', 'POL', 'World #1', 'Seed 1'],
    ['JD', 'Jonas Drake', 'GBR', 'World #5', 'Seed 2'],
    ['TM', 'Theo Martin', 'FRA', 'World #6', 'Seed 3'],
    ['LM', 'Lina Morales', 'ESP', 'World #12', 'Seed 4'],
  ],
};

const newYorkFiveRoundBracket = {
  format: 'Single Elimination',
  rounds: [
    { title: 'Round of 32', date: 'Feb 20', matches: [
      { id: 'r1-1', slot: 1, players: [{ name: 'Fedor Gorst', country: 'us', score: '9', winner: true }, { name: 'Ko Pin Yi', country: 'gb', score: '5' }] },
      { id: 'r1-2', slot: 3, players: [{ name: 'Jayson Shaw', country: 'gb', score: '9', winner: true }, { name: 'Carlo Biado', country: 'de', score: '7' }] },
      { id: 'r1-3', slot: 5, players: [{ name: 'Joshua Filler', country: 'de', score: '9', winner: true }, { name: 'Albin Ouschan', country: 'ch', score: '6' }] },
      { id: 'r1-4', slot: 7, players: [{ name: 'Eklent Kaçi', country: 'us', score: '9', winner: true }, { name: 'Shane Van Boening', country: 'us', score: '8' }] },
      { id: 'r1-5', slot: 9, players: [{ name: 'Chris Melling', country: 'gb', score: '6' }, { name: 'David Alcaide', country: 'de', score: '9', winner: true }] },
      { id: 'r1-6', slot: 11, players: [{ name: 'J. de Rueda', country: 'us', score: '4' }, { name: 'Francisco Sánchez', country: 'de', score: '9', winner: true }] },
      { id: 'r1-7', slot: 13, players: [{ name: 'Aloysius Yapp', country: 'ch', score: '9', winner: true }, { name: 'Skyler Woodward', country: 'us', score: '3' }] },
      { id: 'r1-8', slot: 15, players: [{ name: 'Mariusz Skoneczny', country: 'de', score: '7' }, { name: 'Tyler Styer', country: 'us', score: '9', winner: true }] },
      { id: 'r1-9', slot: 17, players: [{ name: 'Chang Jung-Lin', country: 'ch', score: '9', winner: true }, { name: 'Darren Appleton', country: 'gb', score: '6' }] },
      { id: 'r1-10', slot: 19, players: [{ name: 'Wiktor Zielinski', country: 'de', score: '9', winner: true }, { name: 'Mika Immonen', country: 'ch', score: '7' }] },
      { id: 'r1-11', slot: 21, players: [{ name: 'Niels Feijen', country: 'de', score: '9', winner: true }, { name: 'Dennis Orcollo', country: 'ph', score: '5' }] },
      { id: 'r1-12', slot: 23, players: [{ name: 'Mario He', country: 'de', score: '9', winner: true }, { name: 'Max Lechner', country: 'de', score: '8' }] },
      { id: 'r1-13', slot: 25, players: [{ name: 'Ralf Souquet', country: 'de', score: '9', winner: true }, { name: 'Corey Deuel', country: 'us', score: '6' }] },
      { id: 'r1-14', slot: 27, players: [{ name: 'Thorsten Hohmann', country: 'de', score: '9', winner: true }, { name: 'Earl Strickland', country: 'us', score: '7' }] },
      { id: 'r1-15', slot: 29, players: [{ name: 'Alex Kazakis', country: 'de', score: '9', winner: true }, { name: 'Billy Thorpe', country: 'us', score: '5' }] },
      { id: 'r1-16', slot: 31, players: [{ name: 'Naoyuki Oi', country: 'jp', score: '9', winner: true }, { name: 'Johann Chua', country: 'ph', score: '8' }] },
    ] },
    { title: 'Round of 16', date: 'Feb 21', matches: [
      { id: 'r2-1', slot: 2, players: [{ name: 'Fedor Gorst', country: 'us', score: '9', winner: true }, { name: 'Jayson Shaw', country: 'gb', score: '8' }] },
      { id: 'r2-2', slot: 6, players: [{ name: 'Joshua Filler', country: 'de', score: '6' }, { name: 'Eklent Kaçi', country: 'us', score: '9', winner: true }] },
      { id: 'r2-3', slot: 10, players: [{ name: 'David Alcaide', country: 'de', score: '7' }, { name: 'Francisco Sánchez', country: 'de', score: '9', winner: true }] },
      { id: 'r2-4', slot: 14, players: [{ name: 'Aloysius Yapp', country: 'ch', score: '5' }, { name: 'Tyler Styer', country: 'us', score: '9', winner: true }] },
      { id: 'r2-5', slot: 18, players: [{ name: 'Chang Jung-Lin', country: 'ch', score: '9', winner: true }, { name: 'Wiktor Zielinski', country: 'de', score: '7' }] },
      { id: 'r2-6', slot: 22, players: [{ name: 'Niels Feijen', country: 'de', score: '9', winner: true }, { name: 'Mario He', country: 'de', score: '6' }] },
      { id: 'r2-7', slot: 26, players: [{ name: 'Ralf Souquet', country: 'de', score: '9', winner: true }, { name: 'Thorsten Hohmann', country: 'de', score: '8' }] },
      { id: 'r2-8', slot: 30, players: [{ name: 'Alex Kazakis', country: 'de', score: '9', winner: true }, { name: 'Naoyuki Oi', country: 'jp', score: '5' }] },
    ] },
    { title: 'Quarter Finals', date: 'Feb 22', matches: [
      { id: 'qf-1', slot: 4, players: [{ name: 'Fedor Gorst', country: 'us', score: '9', winner: true }, { name: 'Eklent Kaçi', country: 'us', score: '4' }] },
      { id: 'qf-2', slot: 12, players: [{ name: 'Francisco Sánchez', country: 'de', score: '8' }, { name: 'Tyler Styer', country: 'us', score: '9', winner: true }] },
      { id: 'qf-3', slot: 20, players: [{ name: 'Chang Jung-Lin', country: 'ch', score: '9', winner: true }, { name: 'Niels Feijen', country: 'de', score: '7' }] },
      { id: 'qf-4', slot: 28, players: [{ name: 'Ralf Souquet', country: 'de', score: '6' }, { name: 'Alex Kazakis', country: 'de', score: '9', winner: true }] },
    ] },
    { title: 'Semi Finals', date: 'Feb 23', matches: [
      { id: 'sf-1', slot: 6, players: [{ name: 'Fedor Gorst', country: 'us', score: '9', winner: true }, { name: 'Tyler Styer', country: 'us', score: '6' }] },
      { id: 'sf-2', slot: 22, players: [{ name: 'Chang Jung-Lin', country: 'ch', score: '7' }, { name: 'Alex Kazakis', country: 'de', score: '9', winner: true }] },
    ] },
    { title: 'Final', date: 'Feb 24', isFinal: true, matches: [
      { id: 'final', slot: 16, status: 'live', players: [{ name: 'Fedor Gorst', country: 'us', score: '8', winner: true }, { name: 'Alex Kazakis', country: 'de', score: '6' }] },
    ] },
  ],
};

/**
 * Return the seed-player list for a given tournament ID.
 * Falls back to an empty array for IDs that have no pre-loaded data.
 * @param {string} id
 * @returns {Array<[string, string, string, string, string]>}
 */
export const tournamentDetailContent = {
  tournament_001: {
    description: 'Cairo Open brings together players from across Egypt and the region for open 9-ball competition.',
    maxPlayers: 128,
    venue: 'Cairo Billiard Club',
    prizePool: 'Prize pool to be announced',
    registration: 'Registration open',
  },
  tournament_002: {
    description: 'Dubai Masters is an invitational 10-ball event hosted by the UAE Pool Association.',
    maxPlayers: 64,
    venue: 'Dubai Pool Arena',
    prizePool: 'Prize pool to be announced',
    registration: 'Registration open',
  },
  tournament_003: {
    description: [
      'The St. Helen’s Pool League brings together some of the best Blackball players from across the UK for a two-week competition of skill, strategy, and community. Hosted by Optimum Pool Promotions, this event is known for its welcoming atmosphere, high level of play, and passionate local pool scene.',
      'Whether you’re a seasoned competitor or an emerging talent, St. Helen’s offers the perfect stage to test your game, meet fellow players, and be part of something bigger.',
    ],
    endAt: '2026-09-24',
    playerCount: 32,
    maxPlayers: 32,
    entryFee: '£25',
    prizePool: '£1,500',
    prizeLabel: 'Total Prize Pool',
    registration: { label: 'Registration Open', closesIn: 'Closes in 6 days', countdown: [['6', 'Days'], ['12', 'Hours'], ['24', 'Minutes']] },
    eventCountdown: [['14', 'Days'], ['08', 'Hours'], ['36', 'Minutes'], ['52', 'Seconds']],
    format: { title: 'Single Elimination', lines: ['Blackball · Race to 7', 'Double elimination for top 16', 'Rules: International Rules'] },
    venue: { name: 'St Helens Pool Club', address: ['123 Westfield Road', 'St Helens, WA10 1QL', 'United Kingdom'], image: '/images/european-8ball-cover.png' },
    organizerDescription: 'Supporting pool at every level through professional events, community programs, and player development.',
    schedule: [
      { month: 'SEP', day: '9', title: 'Round 1', date: 'Wed, Sep 9, 2026 · 10:00 AM', venue: 'St Helens Pool Club' },
      { month: 'SEP', day: '12', title: 'Round 2', date: 'Sat, Sep 12, 2026 · 10:00 AM', venue: 'St Helens Pool Club' },
      { month: 'SEP', day: '20', title: 'Semi Finals', date: 'Sun, Sep 20, 2026 · 12:00 PM', venue: 'St Helens Pool Club' },
      { month: 'SEP', day: '24', title: 'Final', date: 'Thu, Sep 24, 2026 · 7:00 PM', venue: 'St Helens Pool Club' },
    ],
    rules: [
      'International Blackball Rules apply',
      'Race to 7 (best of 13)',
      'Double elimination for top 16 players',
      'Standard 8-ball rack and break rules',
      'Sportsmanship and fair play expected',
      'Full rules available on tournament page',
    ],
  },
  tournament_005: {
    description: [
      'The New York Pool Classic brings ambitious amateur players together for four days of competitive 8-ball in the heart of the city. With a deep field, a focused race format, and a welcoming club atmosphere, it is built for players ready to measure their game.',
      'Hosted by NYC Pool Club, the event balances serious competition with a social, community-first experience for local players and visitors alike.',
    ],
    endAt: '2026-02-24',
    playerCount: 128,
    maxPlayers: 128,
    entryFee: '$50',
    prizePool: '$25,000',
    prizeLabel: 'Total Prize Pool',
    registration: { label: 'Registration Open', closesIn: 'Closes in 8 days', countdown: [['8', 'Days'], ['14', 'Hours'], ['30', 'Minutes']] },
    eventCountdown: [['19', 'Days'], ['06', 'Hours'], ['12', 'Minutes'], ['45', 'Seconds']],
    format: { title: 'Amateur Open', lines: ['8-Ball · Race to 7', 'Double elimination through the last 16', 'Rules: WPA 8-Ball Rules'] },
    venue: { name: 'NYC Pool Club', address: ['315 West 39th Street', 'New York, NY 10018', 'United States'], image: '/images/european-8ball-cover.png' },
    organizerDescription: 'Creating an inclusive home for New York’s cue-sports community through tournaments, leagues, and player development.',
    schedule: [
      { month: 'FEB', day: '20', title: 'Opening Round', date: 'Fri, Feb 20, 2026 · 10:00 AM', venue: 'NYC Pool Club' },
      { month: 'FEB', day: '21', title: 'Round 2', date: 'Sat, Feb 21, 2026 · 10:00 AM', venue: 'NYC Pool Club' },
      { month: 'FEB', day: '23', title: 'Semi Finals', date: 'Mon, Feb 23, 2026 · 1:00 PM', venue: 'NYC Pool Club' },
      { month: 'FEB', day: '24', title: 'Final', date: 'Tue, Feb 24, 2026 · 7:00 PM', venue: 'NYC Pool Club' },
    ],
    rules: [
      'WPA 8-Ball Rules apply',
      'Race to 7 in all main-draw matches',
      'Double elimination through the last 16',
      'Standard rack and break procedures apply',
      'Matches are called by the designated referee',
      'Sportsmanship and fair play are expected',
    ],
    bracket: newYorkFiveRoundBracket,
  },
};

export const legacyTournamentDetail = {
  id: 'legacy-cairo-championship',
  title: 'Cairo Championship',
  coverTitle: 'CAIRO CHAMPIONSHIP',
  startAt: '2026-09-17',
  joinedPlayers: 78,
  organizer: { name: 'Cairo Cue Sports', countryCode: 'EG', countryName: 'Egypt' },
  cover: '/images/cairo-championship-cover.png',
  gameType: '9-Ball',
  location: 'Cairo Billiard Club, Cairo, Egypt',
  status: 'live',
  format: 'Double elimination',
  action: 'Join Tournament',
  detail: {
    description: 'Egypt’s premier 9-ball event brings players together for four days of double-elimination competition.',
    maxPlayers: 96,
    venue: 'Cairo Billiard Club',
    prizePool: 'EGP 480,000',
    registration: 'Registration closed',
    seedPlayers: tournamentSeedPlayers.legacy,
  },
};

export function getTournamentDetailContent(id) {
  return {
    seedPlayers: tournamentSeedPlayers[id] ?? [],
    ...(tournamentDetailContent[id] ?? {}),
  };
}
