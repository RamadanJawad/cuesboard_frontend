import { filterTournaments } from '../utils/filterTournaments.js';
import { getTournamentDetailContent } from './tournamentDetail.mock.js';

export const tournamentFixtures = [
  // ── Original fixtures ────────────────────────────────────────────────────
  { id: 'tournament_001', title: 'Cairo Open 2025', coverTitle: 'CAIRO OPEN 2025', startAt: '2025-10-10', joinedPlayers: 128, organizer: { name: 'Egyptian Billiards Federation', countryCode: 'EG', countryName: 'Egypt' }, cover: '/images/cairo-championship-cover.png', gameType: '9-Ball', playedInCountry: 'Egypt', location: 'Cairo, Egypt', status: 'upcoming', format: 'Open to All', action: 'Join Tournament' },
  { id: 'tournament_002', title: 'Dubai Masters 2025', coverTitle: 'DUBAI MASTERS', startAt: '2025-11-05', joinedPlayers: 64, organizer: { name: 'UAE Pool Association', countryCode: 'AE', countryName: 'United Arab Emirates' }, cover: '/images/background.png', gameType: '10-Ball', playedInCountry: 'United Arab Emirates', location: 'Dubai, UAE', status: 'upcoming', format: 'Invitational', action: 'Join Tournament' },
  { id: 'tournament_003', title: 'St. Helen’s Pool League', coverTitle: 'ST. HELEN’S POOL LEAGUE', startAt: '2026-09-09', joinedPlayers: 24, organizer: { name: 'Optimum Pool Promotions', countryCode: 'GB', countryName: 'United Kingdom' }, cover: '/images/european-8ball-cover.png', gameType: 'Blackball', playedInCountry: 'United Kingdom', location: 'St Helens, United Kingdom', status: 'live', format: 'Single Elimination', action: 'Join Tournament' },
  { id: 'tournament_004', title: 'Asian Pool Championship 2025', coverTitle: 'ASIAN POOL CHAMPIONSHIP', startAt: '2026-01-15', joinedPlayers: 128, organizer: { name: 'Thailand Billiards Club', countryCode: 'TH', countryName: 'Thailand' }, cover: '/images/background.png', gameType: '9-Ball', playedInCountry: 'Thailand', location: 'Bangkok, Thailand', status: 'upcoming', format: 'Open', action: 'Join Tournament' },
  { id: 'tournament_005', title: 'New York Pool Classic', coverTitle: 'NEW YORK POOL CLASSIC', startAt: '2026-02-20', joinedPlayers: 96, organizer: { name: 'NYC Pool Club', countryCode: 'US', countryName: 'United States' }, cover: '/images/european-8ball-cover.png', gameType: '8-Ball', playedInCountry: 'United States', location: 'New York, USA', status: 'upcoming', format: 'Amateur', action: 'Join Tournament' },
  { id: 'tournament_006', title: 'Tokyo 10-Ball Open', coverTitle: 'TOKYO 10-BALL OPEN', startAt: '2026-03-08', joinedPlayers: 128, organizer: { name: 'Japan Pool Association', countryCode: 'JP', countryName: 'Japan' }, cover: '/images/background.png', gameType: '10-Ball', playedInCountry: 'Japan', location: 'Tokyo, Japan', status: 'upcoming', format: 'Open', action: 'Join Tournament' },
  { id: 'tournament_007', title: 'Nile Cup 10-Ball', coverTitle: 'NILE CUP', startAt: '2025-09-10', joinedPlayers: 64, organizer: { name: 'Nile Sports Centre', countryCode: 'EG', countryName: 'Egypt' }, cover: '/images/mena-masters-cover.png', gameType: '10-Ball', playedInCountry: 'Egypt', location: 'Cairo, Egypt', status: 'past', format: 'Double elimination', action: 'View Results' },

  // ── Home-page featured events ────────────────────────────────────────────
  { id: 'tournament_008', title: 'Mosconi Cup 2026', coverTitle: 'MOSCONI CUP', startAt: '2026-12-01', joinedPlayers: 10, organizer: { name: 'Matchroom Pool', countryCode: 'GB', countryName: 'United Kingdom' }, cover: '/images/european-8ball-cover.png', gameType: '9-Ball', playedInCountry: 'United Kingdom', location: 'London, United Kingdom', status: 'upcoming', format: 'Team (EU vs USA)', action: 'View Tournament' },
  { id: 'tournament_009', title: 'World Pool Championship 2026', coverTitle: 'WORLD POOL CHAMPIONSHIP', startAt: '2026-02-02', joinedPlayers: 128, organizer: { name: 'World Pool-Billiard Association', countryCode: 'QA', countryName: 'Qatar' }, cover: '/images/background.png', gameType: '10-Ball', playedInCountry: 'Qatar', location: 'Doha, Qatar', status: 'upcoming', format: 'Single elimination', action: 'View Tournament' },
  { id: 'tournament_010', title: 'UK Open 2026', coverTitle: 'UK OPEN', startAt: '2026-05-11', joinedPlayers: 256, organizer: { name: 'Matchroom Pool', countryCode: 'GB', countryName: 'United Kingdom' }, cover: '/images/background.png', gameType: '9-Ball', playedInCountry: 'United Kingdom', location: 'Telford, United Kingdom', status: 'upcoming', format: 'Open', action: 'View Tournament' },

  // ── Home-page upcoming events ────────────────────────────────────────────
  { id: 'tournament_011', title: 'Swiss Open 2026', coverTitle: 'SWISS OPEN 2026', startAt: '2026-09-20', joinedPlayers: 64, organizer: { name: 'Swiss Billiards Federation', countryCode: 'CH', countryName: 'Switzerland' }, cover: '/images/european-8ball-cover.png', gameType: '9-Ball', playedInCountry: 'Switzerland', location: 'Zurich, Switzerland', status: 'upcoming', format: 'Open', action: 'Join Tournament' },
  { id: 'tournament_012', title: 'Baltic Pool Cup 2026', coverTitle: 'BALTIC POOL CUP', startAt: '2026-09-27', joinedPlayers: 48, organizer: { name: 'Latvian Billiards Federation', countryCode: 'LV', countryName: 'Latvia' }, cover: '/images/background.png', gameType: '10-Ball', playedInCountry: 'Latvia', location: 'Riga, Latvia', status: 'upcoming', format: 'Open', action: 'Join Tournament' },
  { id: 'tournament_013', title: 'Manila International 2026', coverTitle: 'MANILA INTERNATIONAL', startAt: '2026-10-05', joinedPlayers: 96, organizer: { name: 'Philippine Billiards & Snooker Congress', countryCode: 'PH', countryName: 'Philippines' }, cover: '/images/background.png', gameType: '9-Ball', playedInCountry: 'Philippines', location: 'Manila, Philippines', status: 'upcoming', format: 'Open', action: 'Join Tournament' },
  { id: 'tournament_014', title: 'European Blackball Tour 2026', coverTitle: 'EUROPEAN BLACKBALL TOUR', startAt: '2026-10-12', joinedPlayers: 80, organizer: { name: 'European Blackball Association', countryCode: 'IE', countryName: 'Ireland' }, cover: '/images/european-8ball-cover.png', gameType: 'Blackball', playedInCountry: 'Ireland', location: 'Dublin, Ireland', status: 'upcoming', format: 'Open', action: 'Join Tournament' },
];

const listingDescriptions = {
  tournament_004: 'A regional 9-ball championship bringing players together in Bangkok.',
  tournament_006: 'An open 10-ball tournament hosted by the Japan Pool Association in Tokyo.',
  tournament_007: 'A Cairo double-elimination event for players competing for the Nile Cup.',
  tournament_008: 'A team event bringing European and United States players together for a global pool showdown.',
  tournament_009: 'An international 10-ball championship bringing top players to Doha, Qatar.',
  tournament_010: 'An open 9-ball competition hosted by Matchroom Pool in Telford.',
  tournament_011: 'An open 9-ball event welcoming players to Zurich for the Swiss title.',
  tournament_012: 'An open 10-ball event bringing the Baltic field together in Riga.',
  tournament_013: 'An international 9-ball event welcoming players to Manila, Philippines.',
  tournament_014: 'An open Blackball event in Dublin, part of the European Blackball Tour.',
};

const listingRaceTo = {
  tournament_003: '7',
  tournament_005: '7',
};

function withListingCardDetails(tournament) {
  const detail = getTournamentDetailContent(tournament.id);

  return {
    ...tournament,
    description: detail.description || listingDescriptions[tournament.id] || '',
    entryFee: detail.entryFee,
    prizePool: detail.prizePool,
    raceTo: listingRaceTo[tournament.id],
  };
}

const MOCK_LATENCY_MS = 180;

function respond(value) {
  return new Promise((resolve) => setTimeout(() => resolve(value), MOCK_LATENCY_MS));
}

export const tournamentsMockApi = {
  list(filters) {
    const items = filters ? filterTournaments(tournamentFixtures, filters) : [...tournamentFixtures];
    return respond(items.map(withListingCardDetails));
  },
  getById(id) {
    return respond(tournamentFixtures.find((tournament) => tournament.id === id) || null);
  },
};
