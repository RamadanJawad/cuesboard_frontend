const leagueId = 'league_001';

export const leaguePlayersByLeagueId = {
  [leagueId]: [
    { id: 'league_001_player_001', leagueId, name: 'Elena Petrova', country: 'Bulgaria', countryCode: 'bg', club: 'Sofia Cue Club', image: '/images/seeding-players/player-01.png', position: '50% 38%' },
    { id: 'league_001_player_002', leagueId, name: 'Luca Moretti', country: 'Italy', countryCode: 'it', club: 'Roma Billiards', image: '/images/seeding-players/player-02.png', position: '50% 38%' },
    { id: 'league_001_player_003', leagueId, name: 'Sofia Lindström', country: 'Sweden', countryCode: 'se', club: 'Stockholm Pool Hall', image: '/images/seeding-players/player-03.png', position: '50% 38%' },
    { id: 'league_001_player_004', leagueId, name: 'Mateo García', country: 'Spain', countryCode: 'es', club: 'Madrid Cue House', image: '/images/seeding-players/player-04.png', position: '50% 38%' },
    { id: 'league_001_player_005', leagueId, name: 'Emil Novák', country: 'Czechia', countryCode: 'cz', club: 'Prague 9-Ball Club', image: '/images/seeding-players/player-05.png', position: '50% 38%' },
    { id: 'league_001_player_006', leagueId, name: 'Clara Dubois', country: 'France', countryCode: 'fr', club: 'Paris Billiards Club', image: '/images/seeding-players/player-06.png', position: '50% 38%' },
    { id: 'league_001_player_007', leagueId, name: 'Daniel Weber', country: 'Germany', countryCode: 'de', club: 'Berlin Pool Arena', image: '/images/seeding-players/player-07.png', position: '50% 38%' },
    { id: 'league_001_player_008', leagueId, name: 'Ana Costa', country: 'Portugal', countryCode: 'pt', club: 'Lisbon Cue Sports', image: '/images/seeding-players/player-08.png', position: '50% 38%' },
  ],
};

export const leagueVenuesByLeagueId = {
  [leagueId]: [
    { id: 'league_001_venue_001', leagueId, name: 'Madrid Cue House', city: 'Madrid', country: 'Spain', address: 'Calle de Alcalá 120, 28009 Madrid', tables: 12, image: '/images/european-8ball-cover.png', description: 'Regional qualifier venue with twelve 9-ball tables.' },
    { id: 'league_001_venue_002', leagueId, name: 'Berlin Pool Arena', city: 'Berlin', country: 'Germany', address: 'Warschauer Straße 36, 10243 Berlin', tables: 10, image: '/images/background.png', description: 'Central European qualifier venue.' },
    { id: 'league_001_venue_003', leagueId, name: 'Paris Billiards Club', city: 'Paris', country: 'France', address: 'Rue de la Roquette 88, 75011 Paris', tables: 8, image: '/images/european-8ball-cover.png', description: 'Western European qualifier venue.' },
    { id: 'league_001_venue_004', leagueId, name: 'Roma 9-Ball Hall', city: 'Rome', country: 'Italy', address: 'Via Ostiense 131, 00154 Roma', tables: 8, image: '/images/background.png', description: 'Championship-stage host venue.' },
  ],
};

export const leagueMatchesByLeagueId = {
  [leagueId]: [
    { id: 'league_001_match_001', leagueId, round: 1, date: '2026-06-13', time: '10:00', playerIds: ['league_001_player_001', 'league_001_player_002'], venueId: 'league_001_venue_001', table: 'Table 1', status: 'completed', score: '7 - 4' },
    { id: 'league_001_match_002', leagueId, round: 1, date: '2026-06-13', time: '10:00', playerIds: ['league_001_player_003', 'league_001_player_004'], venueId: 'league_001_venue_003', table: 'Table 2', status: 'completed', score: '5 - 7' },
    { id: 'league_001_match_003', leagueId, round: 1, date: '2026-06-13', time: '13:00', playerIds: ['league_001_player_005', 'league_001_player_006'], venueId: 'league_001_venue_002', table: 'Table 3', status: 'completed', score: '7 - 2' },
    { id: 'league_001_match_004', leagueId, round: 1, date: '2026-06-13', time: '13:00', playerIds: ['league_001_player_007', 'league_001_player_008'], venueId: 'league_001_venue_004', table: 'Table 1', status: 'completed', score: '6 - 7' },
    { id: 'league_001_match_005', leagueId, round: 2, date: '2026-07-18', time: '10:00', playerIds: ['league_001_player_001', 'league_001_player_003'], venueId: 'league_001_venue_001', table: 'Table 1', status: 'completed', score: '7 - 6' },
    { id: 'league_001_match_006', leagueId, round: 2, date: '2026-07-18', time: '10:00', playerIds: ['league_001_player_002', 'league_001_player_004'], venueId: 'league_001_venue_003', table: 'Table 2', status: 'completed', score: '7 - 3' },
    { id: 'league_001_match_007', leagueId, round: 2, date: '2026-07-18', time: '13:00', playerIds: ['league_001_player_005', 'league_001_player_007'], venueId: 'league_001_venue_002', table: 'Table 3', status: 'completed', score: '4 - 7' },
    { id: 'league_001_match_008', leagueId, round: 2, date: '2026-07-18', time: '13:00', playerIds: ['league_001_player_006', 'league_001_player_008'], venueId: 'league_001_venue_004', table: 'Table 1', status: 'completed', score: '7 - 5' },
    { id: 'league_001_match_009', leagueId, round: 3, date: '2026-10-17', time: '10:00', playerIds: ['league_001_player_001', 'league_001_player_004'], venueId: 'league_001_venue_001', table: 'Table 1', status: 'upcoming', score: '' },
    { id: 'league_001_match_010', leagueId, round: 3, date: '2026-10-17', time: '10:00', playerIds: ['league_001_player_002', 'league_001_player_003'], venueId: 'league_001_venue_003', table: 'Table 2', status: 'upcoming', score: '' },
    { id: 'league_001_match_011', leagueId, round: 3, date: '2026-10-17', time: '13:00', playerIds: ['league_001_player_005', 'league_001_player_008'], venueId: 'league_001_venue_002', table: 'Table 3', status: 'upcoming', score: '' },
    { id: 'league_001_match_012', leagueId, round: 3, date: '2026-10-17', time: '13:00', playerIds: ['league_001_player_006', 'league_001_player_007'], venueId: 'league_001_venue_004', table: 'Table 1', status: 'upcoming', score: '' },
    { id: 'league_001_match_013', leagueId, round: 4, date: '2026-11-07', time: '11:00', playerIds: ['league_001_player_001', 'league_001_player_007'], venueId: 'league_001_venue_004', table: 'Table 1', status: 'upcoming', score: '' },
    { id: 'league_001_match_014', leagueId, round: 4, date: '2026-11-07', time: '11:00', playerIds: ['league_001_player_002', 'league_001_player_005'], venueId: 'league_001_venue_004', table: 'Table 2', status: 'upcoming', score: '' },
  ],
};

export const leaguePointsSystemByLeagueId = {
  [leagueId]: 'Win = 3, Draw = 1, Loss = 0',
};
