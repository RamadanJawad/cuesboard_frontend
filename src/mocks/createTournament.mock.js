import { toCompetitionContract } from '../constants/competitionForm.js';
import { DEFAULT_REGION } from '../constants/defaultRegion.js';

export const createTournamentDraft = {
  type: 'tournament',
  status: 'draft',
  basic: {
    name: '',
    organizer: '',
    cover: '',
    coverCrop: { x: 0.5, y: 0.5, zoom: 1 },
    description: '',
    country: '',
    countryCode: '',
    countryId: '',
    city: '',
    visibility: '',
    approvalRequired: null,
    tags: [],
  },
  gameFormat: {
    gameType: '', discipline: '', ruleset: '', format: '', winConditionType: 'race_to', raceTo: '', bestOf: '', maxPlayers: '', rounds: '', pointsSystem: '', handicap: null, entryFee: '', prizePool: '', currency: DEFAULT_REGION.currency, registrationType: '', breakFormat: '', division: '', acceptedPaymentMethods: [],
  },
  dateVenue: {
    startDate: '', endDate: '', registrationStartDate: '', registrationDeadline: '', estimatedMatchValue: '', estimatedMatchType: '', checkInTime: '', firstMatchTime: '', checkoutTime: '', lastMatchTime: '', timezone: '', venueIds: [], venueNames: [], venueId: '', venueName: '', venueType: '', country: '', city: '', address: '', tables: '', brand: '', tableSize: '', cloth: '', phone: '', email: '', notes: '',
  },
  additional: {
    rules: '', playerRequirements: '', organizerNotes: '', streamUrl: '', supportContact: '', contactEmail: '', whatsapp: '', welcomeMessage: '', socialLinks: [], documents: [], refundPolicy: '', prizeNotes: '', dressType: '',
  },
  confirmed: false,
};

const clone = (value) => JSON.parse(JSON.stringify(value));
const STORAGE_KEY = 'cuearena-create-tournament-draft';

function readSavedDraft() {
  try {
    const saved = globalThis.localStorage?.getItem(STORAGE_KEY);
    const draft = saved ? JSON.parse(saved) : null;
    // Drop the old seeded example draft while preserving drafts entered by the user.
    if (draft?.basic?.name === 'CueBoard Summer Open 2026') return null;
    return draft;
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

export const createTournamentMockApi = {
  async getDraft() { return clone(readSavedDraft() || createTournamentDraft); },
  async saveDraft(draft) { const saved = clone(draft); persistDraft(saved); return saved; },
  async publish(draft) { const saved = clone(draft); persistDraft(saved); return { id: 'tournament_draft_2026', draft: saved, competition: toCompetitionContract('tournament', saved) }; },
};
