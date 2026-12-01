import { joinLeagueMockApi } from '../../mocks/joinLeague.mock';
import { apiConfig } from '../api/config';
import { leagueDetailsService } from './leagueDetails.service';
import { registrationsService } from './registrations.service';

const emptyForm = { fullName: '', dateOfBirth: '', displayName: '', country: '', email: '', phone: '', membershipId: '', notes: '', acceptedTerms: false };

function money(amount, currency) {
  const value = Number(amount) || 0;
  if (value <= 0) return 'Free';
  if (!currency) return new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, minimumFractionDigits: 2 }).format(value); }
  catch { return `${value.toFixed(2)} ${currency || ''}`.trim(); }
}

function dateRange(start, end) {
  return [start, end].filter(Boolean).map((value) => new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })).join(' – ');
}

export const joinLeagueService = {
  async getRegistration(leagueId, draft) {
    if (apiConfig.useMockApi) return joinLeagueMockApi.getRegistration(leagueId, draft);
    const item = await leagueDetailsService.get(leagueId);
    if (!item) throw new Error('League registration details are not available.');
    const details = item.overview || {};
    const additional = details.additionalDetails || {};
    const format = details.format || {};
    const fee = Number(additional.entryFee) || 0;
    const acceptedPaymentMethods = Array.isArray(item.acceptedPaymentMethods) && item.acceptedPaymentMethods.length
      ? item.acceptedPaymentMethods
      : (fee > 0 ? ['online_payment_link'] : []);
    const currency = additional.currency ?? item.currency ?? '';
    const organizer = item.basic?.organizer || item.organizer?.name || '';
    return {
      leagueId,
      form: { ...emptyForm, country: item.country || '' },
      league: {
        id: item.id,
        name: item.name || '',
        coverImage: item.cover || '',
        startDate: details.schedule?.startDate || '',
        endDate: details.schedule?.endDate || '',
        location: item.location || '',
        country: item.country || '',
        playerCount: item.playerCount,
        gameType: format.gameType || '',
        entryFee: fee,
        currency,
        organizer: { name: organizer, flag: item.organizer?.flag || '', logo: item.organizer?.logo || '' },
        summaryDates: dateRange(details.schedule?.startDate, details.schedule?.endDate),
        entryFeeLabel: money(fee, currency),
        approvalRequired: item.approvalRequired,
        acceptedPaymentMethods,
      },
      agreement: null,
    };
  },

  async submitJoinRequest(leagueId, form, league = {}) {
    if (apiConfig.useMockApi && (!form?.fullName || !form?.email || !form?.acceptedTerms)) {
      throw new Error('Complete the league registration details and accept the agreement first.');
    }
    return registrationsService.joinCompetition(leagueId, form?.notes || '', undefined, {
      ...league,
      type: 'league',
      name: league.name,
    }, form?.paymentMethod || null);
  },

  async submitPaymentProof(registrationId, file, note = '') {
    return registrationsService.uploadPaymentProof(registrationId, file);
  },
};
