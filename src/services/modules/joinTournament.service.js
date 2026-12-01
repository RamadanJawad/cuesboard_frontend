import { joinTournamentMockApi } from '../../mocks/joinTournament.mock';
import { apiConfig } from '../api/config';
import { tournamentsService } from './tournaments.service';
import { registrationsService } from './registrations.service';

function money(amount, currency) {
  const value = Number(amount) || 0;
  if (!currency) return value === 0 ? 'Free' : value.toFixed(2);
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, minimumFractionDigits: 2 }).format(value); }
  catch { return `${value.toFixed(2)} ${currency}`; }
}

function tournamentDateRange(start, end) {
  const dates = [start, end].filter(Boolean);
  return dates.map((value) => new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })).join(' – ');
}

export const joinTournamentService = {
  async getRegistration(tournamentId) {
    if (apiConfig.useMockApi) {
      return joinTournamentMockApi.getRegistration(tournamentId);
    }
    const item = await tournamentsService.getById(tournamentId);
    if (!item) throw new Error('Tournament registration details are not available.');
    const fee = Number(item.detail?.entryFeeAmount) || 0;
    const acceptedPaymentMethods = Array.isArray(item.detail?.acceptedPaymentMethods) && item.detail.acceptedPaymentMethods.length
      ? item.detail.acceptedPaymentMethods
      : (fee > 0 ? ['online_payment_link'] : []);
    const currency = item.currency || '';
    const organizer = item.organizer?.name || '';
    return {
      tournamentId,
      form: { fullName: '', dateOfBirth: '', displayName: '', country: '', email: '', phone: '', membershipId: '', notes: '', acceptedTerms: false },
      tournament: {
        title: item.title,
        dates: tournamentDateRange(item.startAt, item.endAt),
        location: item.location || '',
        countryCode: item.organizer?.countryCode?.toLowerCase() || '',
        playerCount: item.detail?.playerCount ?? null,
        gameType: item.gameType || '',
        organizer,
        organizerCode: organizer.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 4).toUpperCase(),
        image: item.cover || '',
        approvalRequired: Boolean(item.detail?.approvalRequired),
        entryFeeAmount: fee,
        entryFee: money(fee, currency),
        total: money(fee, currency),
        currency,
        acceptedPaymentMethods,
      },
    };
  },

  async joinCompetition(competitionId, notes = '', tournament = {}, paymentMethod = null) {
    return registrationsService.joinCompetition(competitionId, notes, undefined, {
      ...tournament,
      name: tournament.title,
      type: 'tournament',
    }, paymentMethod);
  },

  async submitPaymentProof(registrationId, file, note = '') {
    if (apiConfig.useMockApi) {
      return joinTournamentMockApi.submitPaymentProof(registrationId, file, note);
    }
    return registrationsService.uploadPaymentProof(registrationId, file);
  },
};
