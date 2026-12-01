import { leagueDetailsMockApi } from './leagueDetails.mock';

const clone = (value) => JSON.parse(JSON.stringify(value));

const demoLeagueAgreement = {
  title: 'Demo League Agreement',
  description: 'Sample terms for this league preview. The organizer should replace them with the published league agreement before registration opens.',
  required: true,
  content: [
    '<h3>1. Registration</h3>',
    '<p>Provide accurate player and contact details. Sending a join request does not reserve a place. The organizer reviews each request and confirms your place after approval and any required payment.</p>',
    '<h3>2. League fees and payment</h3>',
    '<p>Any entry fee is shown in the league summary. If payment is required, follow the organizer’s instructions and submit proof of the completed transaction. Your place is confirmed after the organizer approves your request.</p>',
    '<h3>3. League rules and conduct</h3>',
    '<p>Follow the published league rules and instructions shared by the organizer and match officials. Treat other players, staff, and venue guests respectfully. Contact the organizer if you need to report a dispute or request an adjustment.</p>',
    '<h3>4. Schedule and venues</h3>',
    '<p>Check the published schedule and venue details before the season begins. The organizer will send schedule changes to the contact details provided during registration.</p>',
    '<h3>5. Withdrawals and refunds</h3>',
    '<p>Contact the organizer promptly if you need to withdraw. Any league entry fee follows the league’s published refund rules and applicable law.</p>',
    '<h3>6. Player information</h3>',
    '<p>Your name and display name may be visible to other players and organizers. Your email address and phone number are used for league registration confirmations and updates.</p>',
  ].join(''),
};

function draftToLeague(draft) {
  if (!draft) return null;
  const primaryVenue = draft.venues?.find((venue) => venue.primary) || draft.venues?.[0];
  const country = draft.basic?.country || '';
  return {
    id: 'league_preview',
    name: draft.basic?.name || 'League preview',
    coverImage: draft.basic?.cover || draft.additional?.cover || '/images/european-8ball-cover.png',
    startDate: draft.schedule?.startDate || '',
    endDate: draft.schedule?.endDate || '',
    location: [draft.basic?.city || primaryVenue?.city, country].filter(Boolean).join(', '),
    country,
    playerCount: Number(draft.format?.maxPlayers) || 0,
    gameType: draft.format?.gameType || '',
    entryFee: Number(draft.format?.entryFee) || 0,
    acceptedPaymentMethods: Array.isArray(draft.format?.acceptedPaymentMethods) ? draft.format.acceptedPaymentMethods : [],
    currency: 'GBP',
    organizer: {
      name: draft.basic?.organizer || 'League organizer',
      country,
      flag: country === 'United Kingdom' ? 'gb' : 'global',
      logo: '',
    },
  };
}

const emptyForm = {
  fullName: '',
  dateOfBirth: '',
  displayName: '',
  country: 'United Kingdom',
  email: '',
  phone: '',
  membershipId: '',
  notes: '',
  acceptedTerms: false,
};

export const joinLeagueMockApi = {
  async getRegistration(leagueId, draft) {
    const league = leagueId === 'league_preview'
      ? draftToLeague(draft)
      : await leagueDetailsMockApi.get(leagueId);
    if (!league) throw new Error('League registration details are not available.');

    return {
      leagueId,
      form: { ...emptyForm, country: league.organizer?.country || emptyForm.country },
      league: clone(league),
      agreement: clone(demoLeagueAgreement),
    };
  },

  async submitJoinRequest(leagueId, form) {
    if (!leagueId || !form?.fullName || !form?.email || !form?.acceptedTerms) {
      throw new Error('Complete the league registration details and accept the agreement first.');
    }
    return {
      leagueId,
      status: 'pending',
      submittedAt: new Date().toISOString(),
    };
  },

  async submitPaymentProof(leagueId, file, note = '') {
    if (!leagueId || !file) throw new Error('A league and payment screenshot are required.');
    return {
      leagueId,
      fileName: file.name,
      fileSize: file.size,
      note: note.trim(),
      status: 'submitted',
      submittedAt: new Date().toISOString(),
    };
  },
};
