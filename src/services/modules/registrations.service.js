import { ApiError, apiClient, getAuthSessionSnapshot } from '../api/client.js';
import { apiConfig } from '../api/config.js';
import { registrationStatusValues } from '../../constants/registrationStatuses.js';

const base = '/api';
let mockRowsPromise;
const mockDetails = new Map();
const mockPlayerRegistrationIds = new Set();

function legacyStatus(request) {
  if (request.approvalStatus === 'approved') return 'approved';
  if (request.approvalStatus === 'rejected') return 'rejected';
  if (request.paymentStatus === 'payment_sent') return 'payment_link_sent';
  return 'pending';
}

function toMockRegistration(request, players, competitions) {
  const player = players.find((item) => item.id === request.playerId);
  const competition = competitions.find((item) => item.id === request.competitionId);
  const match = String(request.entryFee || '').match(/[\d,.]+/);
  const amount = match ? (Number(match[0].replaceAll(',', '')) || 0).toFixed(2) : '0.00';
  return {
    id: request.id,
    competition_id: request.competitionId,
    competition: {
      id: request.competitionId,
      type: request.type,
      name: competition?.title || request.competitionId,
      cover: competition?.cover || null,
      start_date: competition?.startAt || null,
      end_date: competition?.endAt || null,
    },
    player: { id: request.playerId, name: player?.name || request.playerName || '', image: player?.image || null },
    status: legacyStatus(request),
    notes: null,
    entry_fee_amount: amount,
    currency: amount === '0.00' ? null : 'GBP',
    created_at: request.requestDate,
    approved_at: null,
    rejected_at: null,
    reviewed_at: null,
    rejection_reason: null,
    payment_link: null,
    payment_link_issued_at: null,
    payment_link_email_delivered_at: null,
    payment_link_prepared_at: null,
    payment_link_sent_at: null,
    payment_proof: null,
    payment_method: null,
    payment_instructions: null,
    payment_instructions_sent_at: null,
    payment_rejection_reason: null,
    cash_received_at: null,
    payment_proof_attempts: [],
    status_history: [],
    has_payment_proof: false,
    _mock: true,
  };
}

async function getMockRows() {
  if (!mockRowsPromise) {
    mockRowsPromise = import('../../mocks/organizer.mock.js').then(({ organizerMockApi }) => organizerMockApi.load()).then((data) => {
      const rows = (data.joinRequests || []).map((request) => toMockRegistration(request, data.joinRequestPlayers || [], data.joinRequestCompetitions || []));
      rows.forEach((row) => mockDetails.set(String(row.id), row));
      return rows;
    });
  }
  return mockRowsPromise;
}

function mockPage(rows, filters = {}) {
  const q = String(filters.search || '').trim().toLocaleLowerCase();
  const filtered = rows.filter((row) => (!filters.status || row.status === filters.status)
    && (!filters.type || row.competition?.type === filters.type)
    && (!filters.competition_id || String(row.competition_id) === String(filters.competition_id))
    && (!q || `${row.player?.name || ''} ${row.competition?.name || ''}`.toLocaleLowerCase().includes(q)));
  const sorted = filtered.slice().sort((a, b) => {
    const direction = filters.sort === 'created_at' ? 1 : -1;
    return direction * (String(a.created_at || '').localeCompare(String(b.created_at || '')) || String(a.id).localeCompare(String(b.id)));
  });
  const perPage = validPageSize(filters.per_page);
  const currentPage = Math.max(1, Number(filters.page) || 1);
  const start = (currentPage - 1) * perPage;
  const total = sorted.length;
  if (filters.return_all === true || filters.return_all === 1 || filters.return_all === '1') {
    return {
      items: sorted,
      pagination: { total, count: total, perPage: total, currentPage: 1, totalPages: 1, lastPage: 1 },
    };
  }
  return {
    items: sorted.slice(start, start + perPage),
    pagination: { total, count: Math.min(perPage, Math.max(0, total - start)), perPage, currentPage, totalPages: Math.max(1, Math.ceil(total / perPage)), lastPage: Math.max(1, Math.ceil(total / perPage)) },
  };
}

function authOptions(session = getAuthSessionSnapshot()) {
  return { authenticated: true, token: session.token, session };
}

function payloadData(response) {
  if (response?.success !== 1 || response?.status === 0) {
    throw new ApiError(response?.code || 400, response);
  }
  return response.data;
}

function pageData(response) {
  const data = payloadData(response);
  if (!data || !Array.isArray(data.data)) throw new Error('The registrations response was invalid.');
  return {
    items: data.data,
    pagination: {
      total: data.total,
      count: data.count,
      perPage: data.per_page ?? data.count ?? data.data.length,
      currentPage: data.current_page ?? 1,
      totalPages: data.total_pages ?? data.last_page ?? 1,
      lastPage: data.last_page ?? data.total_pages ?? 1,
    },
  };
}

function normalizeApprovedCompetitionPage(response) {
  const data = payloadData(response);
  if (!data || !Array.isArray(data.data)) throw new Error('The approved competitions response was invalid.');
  return {
    items: data.data.map((competition) => {
      if (!competition || competition.id == null || typeof competition.name !== 'string') {
        throw new Error('The approved competition item was invalid.');
      }
      return {
        id: competition.id,
        registrationId: competition.registration?.id ?? null,
        approvedAt: competition.registration?.approved_at ?? null,
        name: competition.name,
        type: competition.type,
        date: competition.start_date || competition.end_date || null,
        location: competition.location?.city || null,
        image: competition.cover || null,
        status: 'approved',
        entryFee: competition.entry_fee,
        prizePool: competition.prize_pool,
        currency: competition.currency,
        gameType: competition.game_type,
        discipline: competition.discipline,
        format: competition.format,
        processStatus: competition.process_status,
        matches: competition.matches || null,
      };
    }),
    pagination: {
      total: data.total ?? data.count ?? data.data.length,
      count: data.count ?? data.data.length,
      perPage: data.per_page ?? 12,
      currentPage: data.current_page ?? 1,
      totalPages: data.total_pages ?? data.last_page ?? 1,
      lastPage: data.last_page ?? data.total_pages ?? 1,
    },
  };
}

function validPageSize(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 50) : 12;
}

function normalizeFilters(filters = {}) {
  const params = {};
  if (registrationStatusValues.includes(filters.status)) params.status = filters.status;
  if (['tournament', 'league'].includes(filters.type)) params.type = filters.type;
  if (filters.competition_id !== undefined && filters.competition_id !== '') params.competition_id = filters.competition_id;
  if (filters.search?.trim()) params.search = filters.search.trim();
  if (['created_at', '-created_at'].includes(filters.sort)) params.sort = filters.sort;
  if (filters.return_all === true || filters.return_all === 1 || filters.return_all === '1') {
    params.return_all = 1;
    return params;
  }
  params.page = Math.max(1, Number(filters.page) || 1);
  params.per_page = validPageSize(filters.per_page);
  return params;
}

function normalizeCompetitionFilters(filters = {}) {
  const params = { page: Math.max(1, Number(filters.page) || 1), per_page: validPageSize(filters.per_page) };
  if (registrationStatusValues.includes(filters.status)) params.status = filters.status;
  if (filters.search?.trim()) params.search = filters.search.trim();
  if (['created_at', '-created_at'].includes(filters.sort)) params.sort = filters.sort;
  return params;
}

function normalizePlayerFilters(filters = {}) {
  const params = { page: Math.max(1, Number(filters.page) || 1), per_page: validPageSize(filters.per_page) };
  if (registrationStatusValues.includes(filters.status)) params.status = filters.status;
  return params;
}

function requiredRegistration(response) {
  const registration = payloadData(response);
  if (!registration || typeof registration !== 'object' || Array.isArray(registration) || registration.id == null) {
    throw new Error('The registration response was invalid.');
  }
  return registration;
}

export const registrationsService = {
  async getCompetitionPaymentMethods(competitionId, type, session = getAuthSessionSnapshot()) {
    if (competitionId == null || !['tournament', 'league'].includes(type)) return [];
    if (apiConfig.useMockApi) {
      const row = [...mockDetails.values()].find((item) => String(item.competition_id) === String(competitionId));
      const methods = row?.competition?.accepted_payment_methods;
      if (Array.isArray(methods) && methods.length) return methods;
      return Number(row?.entry_fee_amount) > 0 ? ['online_payment_link'] : [];
    }
    const competition = payloadData(await apiClient.get(`${base}/competitions/${encodeURIComponent(competitionId)}`, {}, authOptions(session)));
    if (!competition || String(competition.id) !== String(competitionId) || competition.type !== type) {
      throw new Error('Competition payment methods are unavailable.');
    }
    const methods = competition.accepted_payment_methods;
    if (Array.isArray(methods) && methods.length) return methods;
    const fee = Number(competition.entry_fee) || 0;
    return fee > 0 ? ['online_payment_link'] : [];
  },

  async joinCompetition(competitionId, notes = '', session = getAuthSessionSnapshot(), mockCompetition = {}, paymentMethod = null) {
    const trimmedNotes = String(notes || '').trim();
    if (apiConfig.useMockApi) {
      const fee = Number(mockCompetition.entryFeeAmount ?? mockCompetition.entryFee) || 0;
      const status = fee <= 0 && mockCompetition.approvalRequired === false ? 'approved' : 'pending';
      const registration = {
        id: `mock-registration-${Date.now()}`,
        competition_id: competitionId,
        competition: { id: competitionId, type: mockCompetition.type || '', name: mockCompetition.name || mockCompetition.title || '', cover: mockCompetition.cover || mockCompetition.image || null, start_date: mockCompetition.startDate || null, end_date: mockCompetition.endDate || null, accepted_payment_methods: mockCompetition.acceptedPaymentMethods || [] },
        player: null,
        status,
        notes: trimmedNotes || null,
        entry_fee_amount: fee.toFixed(2),
        currency: fee > 0 ? (mockCompetition.currency || 'GBP') : null,
        created_at: new Date().toISOString(),
        approved_at: status === 'approved' ? new Date().toISOString() : null,
        rejection_reason: null,
        payment_link: null,
        payment_method: paymentMethod || null,
        payment_instructions: null,
        payment_instructions_sent_at: null,
        payment_proof_attempts: [],
        available_actions: { upload_payment_proof: false, change_payment_method: false },
        payment_proof: null,
        status_history: [],
      };
      mockDetails.set(String(registration.id), registration);
      mockPlayerRegistrationIds.add(String(registration.id));
      return registration;
    }
    return requiredRegistration(await apiClient.post(
      `${base}/competitions/${encodeURIComponent(competitionId)}/registrations`,
      { ...(trimmedNotes ? { notes: trimmedNotes } : {}), ...(paymentMethod ? { payment_method: paymentMethod } : {}) },
      authOptions(session),
    ));
  },

  async getMyRegistrations(filters = {}, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) return mockPage([...mockPlayerRegistrationIds].map((id) => mockDetails.get(id)).filter(Boolean), filters);
    return pageData(await apiClient.get(`${base}/me/competition-registrations`, normalizePlayerFilters(filters), authOptions(session)));
  },

  async getMyApprovedCompetitions(filters = {}, session = getAuthSessionSnapshot()) {
    const params = {
      filter: ['all', 'upcoming', 'active', 'live', 'past', 'completed'].includes(filters.filter) ? filters.filter : 'upcoming',
      per_page: validPageSize(filters.per_page),
      page: Math.max(1, Number(filters.page) || 1),
    };
    if (['tournament', 'league'].includes(filters.type)) params.type = filters.type;
    if (filters.search?.trim()) params.search = filters.search.trim();
    if (filters.city?.trim()) params.city = filters.city.trim();
    if (filters.game_type?.trim()) params.game_type = filters.game_type.trim();
    if (['draft', 'published'].includes(filters.status)) params.status = filters.status;
    if (['waiting_registration', 'match_generated', 'in_progress', 'completed', 'cancelled'].includes(filters.process_status)) {
      params.process_status = filters.process_status;
    }
    if (['date_desc', 'date_asc', 'name_asc', 'name_desc'].includes(filters.sort)) params.sort = filters.sort;
    if (apiConfig.useMockApi) {
      const { playersMockApi } = await import('../../mocks/players.mock.js');
      const dashboard = await playersMockApi.getCurrentDashboard();
      const items = (dashboard?.upcomingCompetitions || [])
        .filter((item) => item.status === 'registered')
        .map((item) => ({
          id: item.id,
          registrationId: item.id,
          approvedAt: null,
          name: item.name,
          type: item.type,
          date: item.date || null,
          location: item.location || null,
          image: item.image || null,
          status: 'approved',
          entryFee: null,
          prizePool: null,
          currency: null,
        }));
      const pageSize = params.per_page;
      const start = (params.page - 1) * pageSize;
      return {
        items: items.slice(start, start + pageSize),
        pagination: { total: items.length, count: Math.min(pageSize, Math.max(0, items.length - start)), perPage: pageSize, currentPage: params.page, totalPages: Math.max(1, Math.ceil(items.length / pageSize)), lastPage: Math.max(1, Math.ceil(items.length / pageSize)) },
      };
    }
    return normalizeApprovedCompetitionPage(await apiClient.get(`${base}/me/competitions`, params, authOptions(session)));
  },

  async getRegistrationDetails(registrationId, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) {
      const row = mockDetails.get(String(registrationId));
      if (!row) throw new Error('Registration not found.');
      return row;
    }
    return requiredRegistration(await apiClient.get(`${base}/registrations/${encodeURIComponent(registrationId)}`, {}, authOptions(session)));
  },

  async uploadPaymentProof(registrationId, file, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) {
      const row = mockDetails.get(String(registrationId)) || { id: registrationId };
      const submittedAt = new Date().toISOString();
      const proof = { id: `mock-proof-${Date.now()}`, attempt_number: (row.payment_proof_attempts?.length || 0) + 1, original_filename: file?.name || '', mime_type: file?.type || '', file_size: file?.size || 0, submitted_at: submittedAt, status: 'under_review' };
      const attempts = [...(row.payment_proof_attempts || []), proof];
      const updated = { ...row, status: 'payment_under_review', payment_proof: proof, payment_proof_attempts: attempts, has_payment_proof: true, payment_rejection_reason: null, available_actions: { change_payment_method: false, upload_payment_proof: false, approve: true, reject: false, reject_payment_proof: true, issue_payment_instructions: false, confirm_cash_received: false } };
      mockDetails.set(String(registrationId), updated);
      return updated;
    }
    const form = new FormData();
    form.append('payment_proof', file);
    return requiredRegistration(await apiClient.post(`${base}/registrations/${encodeURIComponent(registrationId)}/payment-proof`, form, authOptions(session)));
  },

  async getPaymentProof(registrationId, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) throw new Error('This mock registration has no payment proof to display.');
    const result = await apiClient.getBlob(`${base}/registrations/${encodeURIComponent(registrationId)}/payment-proof`, {}, authOptions(session));
    if (!result.contentType.startsWith('image/')) throw new Error('The payment proof response was not an image.');
    return result.blob;
  },

  async getPaymentProofAttempt(registrationId, attemptId, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) throw new Error('Historical payment proof is not available in mock mode.');
    const result = await apiClient.getBlob(`${base}/registrations/${encodeURIComponent(registrationId)}/payment-proof-attempts/${encodeURIComponent(attemptId)}`, {}, authOptions(session));
    if (!result.contentType.startsWith('image/')) throw new Error('The payment proof response was not an image.');
    return result.blob;
  },

  async changePaymentMethod(registrationId, paymentMethod, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) {
      const row = mockDetails.get(String(registrationId));
      if (!row) throw new Error('Registration not found.');
      return updateMock(registrationId, {
        status: 'pending', payment_method: paymentMethod, payment_instructions: null,
        payment_instructions_sent_at: null, payment_link: null, payment_rejection_reason: null,
        available_actions: { change_payment_method: true, issue_payment_instructions: true, upload_payment_proof: false, approve: false, confirm_cash_received: false },
      });
    }
    return requiredRegistration(await apiClient.patch(`${base}/registrations/${encodeURIComponent(registrationId)}/payment-method`, { payment_method: paymentMethod }, authOptions(session)));
  },

  async getOrganizerRegistrations(filters = {}, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) return mockPage((await getMockRows()).map((row) => mockDetails.get(String(row.id)) || row), filters);
    return pageData(await apiClient.get(`${base}/organizer/registrations`, normalizeFilters(filters), authOptions(session)));
  },

  async getApprovedSeedingRegistrations(competitionId, session = getAuthSessionSnapshot()) {
    if (competitionId == null || competitionId === '') throw new Error('A competition ID is required.');
    const result = await this.getOrganizerRegistrations({
      status: 'approved',
      return_all: 1,
      competition_id: competitionId,
    }, session);
    const items = result.items
      .filter((item) => String(item.competition_id ?? item.competition?.id) === String(competitionId))
      .map((item) => ({
        ...item,
        playerId: String(item.player?.id ?? item.player_id ?? item.playerId ?? ''),
        playerName: item.player?.name || item.player_name || item.playerName || '',
        approvalStatus: item.status || item.approvalStatus || '',
      }));
    return {
      items,
      pagination: { total: items.length, count: items.length, perPage: items.length, currentPage: 1, totalPages: 1, lastPage: 1 },
    };
  },

  async getCompetitionRegistrations(competitionId, filters = {}, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) return mockPage((await getMockRows()).map((row) => mockDetails.get(String(row.id)) || row).filter((row) => String(row.competition_id) === String(competitionId)), filters);
    return pageData(await apiClient.get(`${base}/organizer/competitions/${encodeURIComponent(competitionId)}/registrations`, normalizeCompetitionFilters(filters), authOptions(session)));
  },

  async getOrganizerRegistrationDetails(registrationId, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) {
      const row = mockDetails.get(String(registrationId)) || (await getMockRows()).find((item) => String(item.id) === String(registrationId));
      if (!row) throw new Error('Registration not found.');
      return row;
    }
    return requiredRegistration(await apiClient.get(`${base}/organizer/registrations/${encodeURIComponent(registrationId)}`, {}, authOptions(session)));
  },

  async issuePaymentLink(registrationId, paymentLink, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) {
      const row = mockDetails.get(String(registrationId)) || (await getMockRows()).find((item) => String(item.id) === String(registrationId));
      if (!row) throw new Error('Registration not found.');
      const updated = { ...row, status: 'payment_link_sent', payment_link: paymentLink, payment_link_issued_at: new Date().toISOString(), payment_link_prepared_at: new Date().toISOString(), payment_link_email_delivered_at: null, payment_link_sent_at: null, available_actions: { change_payment_method: true, upload_payment_proof: true, approve: false, reject: false, reject_payment_proof: false, issue_payment_instructions: false, confirm_cash_received: false } };
      mockDetails.set(String(registrationId), updated);
      return updated;
    }
    return requiredRegistration(await apiClient.put(`${base}/organizer/registrations/${encodeURIComponent(registrationId)}/payment-link`, { payment_link: paymentLink }, authOptions(session)));
  },

  async issuePaymentInstructions(registrationId, instructions, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) {
      const row = mockDetails.get(String(registrationId)) || (await getMockRows()).find((item) => String(item.id) === String(registrationId));
      if (!row) throw new Error('Registration not found.');
      const paymentLink = instructions.payment_link || null;
      return updateMock(registrationId, {
        status: 'payment_link_sent', payment_link: paymentLink,
        payment_instructions: { ...instructions }, payment_instructions_sent_at: new Date().toISOString(),
        available_actions: { change_payment_method: true, upload_payment_proof: instructions.cash_type === 'wallet_transfer' || row.payment_method !== 'cash', approve: false, reject: false, reject_payment_proof: false, issue_payment_instructions: false, confirm_cash_received: row.payment_method === 'cash' },
      });
    }
    return requiredRegistration(await apiClient.put(`${base}/organizer/registrations/${encodeURIComponent(registrationId)}/payment-instructions`, instructions, authOptions(session)));
  },

  async recordCashReceipt(registrationId, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) {
      return updateMock(registrationId, {
        cash_received_at: new Date().toISOString(),
        available_actions: { change_payment_method: false, upload_payment_proof: false, approve: true, reject: false, reject_payment_proof: false, issue_payment_instructions: false, confirm_cash_received: false },
      });
    }
    return requiredRegistration(await apiClient.post(`${base}/organizer/registrations/${encodeURIComponent(registrationId)}/cash-receipt`, {}, authOptions(session)));
  },

  async approveRegistration(registrationId, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) return updateMock(registrationId, { status: 'approved', approved_at: new Date().toISOString() });
    return requiredRegistration(await apiClient.post(`${base}/organizer/registrations/${encodeURIComponent(registrationId)}/approve`, {}, authOptions(session)));
  },

  async rejectRegistration(registrationId, reason, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) return updateMock(registrationId, { status: 'rejected', rejection_reason: reason, rejected_at: new Date().toISOString() });
    return requiredRegistration(await apiClient.post(`${base}/organizer/registrations/${encodeURIComponent(registrationId)}/reject`, { reason }, authOptions(session)));
  },

  async rejectPaymentProof(registrationId, reason, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) {
      const row = mockDetails.get(String(registrationId));
      const legacy = !row?.payment_method;
      const attempts = Array.isArray(row?.payment_proof_attempts) ? row.payment_proof_attempts : [];
      const currentAttempt = attempts.at(-1);
      if (currentAttempt) currentAttempt.status = 'rejected', currentAttempt.rejected_at = new Date().toISOString(), currentAttempt.rejection_reason = reason;
      return updateMock(registrationId, {
        status: legacy ? 'payment_rejected' : 'payment_link_sent', rejection_reason: reason,
        payment_rejection_reason: reason, rejected_at: new Date().toISOString(), payment_proof_attempts: attempts,
        available_actions: legacy ? {} : { change_payment_method: true, upload_payment_proof: true, approve: false, reject: false, reject_payment_proof: false, issue_payment_instructions: false, confirm_cash_received: false },
      });
    }
    return requiredRegistration(await apiClient.post(`${base}/organizer/registrations/${encodeURIComponent(registrationId)}/reject-payment`, { reason }, authOptions(session)));
  },
};

function updateMock(registrationId, changes) {
  const current = mockDetails.get(String(registrationId));
  if (!current) throw new Error('Registration not found.');
  const updated = { ...current, ...changes };
  mockDetails.set(String(registrationId), updated);
  return updated;
}
