const joinTournamentRegistration = {
  form: {
    fullName: 'Alex Carter',
    dateOfBirth: 'Mar 14, 1998',
    displayName: 'AlexC',
    country: 'United Kingdom',
    email: 'alex.carter@email.com',
    phone: '+44 7123 456789',
    membershipId: 'CA124578',
    notes: 'Looking forward to this tournament!',
    acceptedTerms: false,
  },
  tournament: {
    title: 'Spots & Stripes Champions League - Stage Two',
    dates: 'Sep 3, 2026 - Sep 18, 2026',
    location: 'Manchester, United Kingdom',
    countryCode: 'gb',
    playerCount: 8,
    gameType: 'Blackball',
    organizer: 'Spots&Stripes',
    organizerCode: 'S&S',
    image: '/images/background.png',
    status: 'Live',
    approvalRequired: true,
    entryFeeAmount: 25,
    acceptedPaymentMethods: ['online_payment_link', 'cash', 'bank_transfer'],
    entryFee: '£25.00',
    total: '£25.00',
  },
};

export const joinTournamentMockApi = {
  async getRegistration(tournamentId) {
    return {
      tournamentId,
      form: { ...joinTournamentRegistration.form },
      tournament: { ...joinTournamentRegistration.tournament },
    };
  },

  async submitPaymentProof(tournamentId, file, note = '') {
    if (!tournamentId || !file) throw new Error('A tournament and payment screenshot are required.');
    return {
      id: tournamentId,
      status: 'payment_under_review',
      payment_proof: {
        original_filename: file.name,
        mime_type: file.type,
        file_size: file.size,
        submitted_at: new Date().toISOString(),
      },
    };
  },
};
