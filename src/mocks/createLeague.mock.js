import { toCompetitionContract } from '../constants/competitionForm.js';
import { DEFAULT_REGION } from '../constants/defaultRegion.js';

const image = { cover: '/images/background.png', venue: '/images/background.png' };

export const createLeagueDraft = {
  type: 'league',
  basic: { name: 'CueBoard Premier League', organizer: 'UK Pool Association', description: 'A competitive league for passionate 8-ball players. Open to all skill levels. Play. Compete. Improve. Together.', country: 'United Kingdom', city: 'Manchester', visibility: 'Public', approvalRequired: true, tags: ['8-Ball', 'Competitive', 'Beginner Friendly', 'Local'], cover: image.cover, coverCrop: { x: 0.5, y: 0.5, zoom: 1 } },
  format: { gameType: 'Pool', discipline: 'Blackball', ruleset: 'World Pool Rules', format: 'round_robin', winConditionType: 'race_to', raceTo: 7, bestOf: '', maxPlayers: 8, rounds: 1, pointsSystem: 'Win = 3, Draw = 1, Loss = 0', handicap: false, division: 'All Levels', breakFormat: 'winner_break', registrationType: 'open', entryFee: 0, prizePool: 0, prizeNotes: '', playerRequirements: '', acceptedPaymentMethods: [] },
  schedule: { seasonName: 'Spring 2026 League', startDate: '2026-04-07', endDate: '2026-06-30', registrationStartDate: '2026-03-10', registrationDeadline: '2026-04-03', matchDays: ['Tue', 'Thu'], estimatedMatchValue: '', estimatedMatchType: '', checkInTime: '', firstMatchTime: '19:00', lastMatchTime: '', checkoutTime: '', timezone: 'GMT', matchFrequency: 'Weekly', breakWeeks: 2 },
  venues: [
    { id: 'venue_1', name: 'Corner Pocket Sports Club', image: image.venue, address: '123 High Street, Manchester, M1 1AB', city: 'Manchester', lat: 53.4808, lng: -2.2426, tables: 12, primary: true, description: 'A modern pool and snooker club with professional tables and a welcoming league-night atmosphere.' },
    { id: 'venue_2', name: 'Riverside Billiards', image: image.cover, address: '45 Mill Lane, Salford, M3 5PL', city: 'Salford', lat: 53.4829, lng: -2.2555, tables: 8, primary: false, description: 'Dedicated tables for league play and community events.' },
  ],
  additional: { contactEmail: 'league@cornerpocketclub.co.uk', whatsapp: '', supportContact: 'league@cornerpocketclub.co.uk', streamUrl: '', welcomeMessage: 'All skill levels are welcome! This league is about great matches, good people, and growing our pool community.', dressType: '', prizeNotes: '', refundPolicy: 'Standard refund policy', playerRequirements: '', rules: '', documents: [{ id: 'document_1', name: 'Player Guide.pdf', size: '2.4 MB' }, { id: 'document_2', name: 'League Handbook.pdf', size: '1.8 MB' }], socialLinks: ['https://www.cornerpocketclub.co.uk', 'https://instagram.com/cuearena_league'] },
  confirmed: false,
};

export function createDefaultLeagueDraft() {
  return JSON.parse(JSON.stringify(createLeagueDraft));
}

export function createNewLeagueDraft() {
  const draft = createDefaultLeagueDraft();
  draft.basic = {
    ...draft.basic,
    name: '', organizer: '', description: '', country: '', countryId: '', countryCode: '', city: '',
    visibility: '', approvalRequired: false, tags: [], cover: '', coverFile: null,
  };
  draft.format = {
    ...draft.format,
    gameType: '', discipline: '', ruleset: '', format: '', winConditionType: 'race_to', raceTo: '', bestOf: '',
    maxPlayers: '', rounds: '', pointsSystem: '', handicap: false, division: '', breakFormat: '', registrationType: '',
    entryFee: '', prizePool: '', prizeNotes: '', playerRequirements: '', currency: DEFAULT_REGION.currency,
  };
  draft.schedule = {
    ...draft.schedule,
    seasonName: '', startDate: '', endDate: '', registrationStartDate: '', registrationDeadline: '', matchDays: [],
    estimatedMatchValue: '', estimatedMatchType: '', checkInTime: '', firstMatchTime: '', lastMatchTime: '', checkoutTime: '',
    timezone: '', matchFrequency: '', breakWeeks: '',
  };
  draft.venues = [];
  draft.additional = {
    ...draft.additional,
    contactEmail: '', whatsapp: '', supportContact: '', streamUrl: '', welcomeMessage: '', dressType: '', prizeNotes: '',
    refundPolicy: '', playerRequirements: '', rules: '', documents: [], socialLinks: [],
  };
  draft.confirmed = false;
  return draft;
}

const STORAGE_KEY = 'cuearena-create-league-draft';

function readSavedDraft() {
  try {
    const saved = globalThis.localStorage?.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

function persistDraft(draft) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Keep the in-memory mock usable when browser storage is unavailable.
  }
}

export const createLeagueMockApi = {
  async getDraft() { return JSON.parse(JSON.stringify(readSavedDraft() || createNewLeagueDraft())); },
  async getCompetition(id) { return { ...(readSavedDraft() || createDefaultLeagueDraft()), id, status: 'published' }; },
  async saveDraft(draft) { const saved = JSON.parse(JSON.stringify(draft)); persistDraft(saved); return saved; },
  async publish(draft) { const saved = JSON.parse(JSON.stringify(draft)); const result = { ...saved, competition: toCompetitionContract('league', saved) }; persistDraft(saved); return result; },
};
