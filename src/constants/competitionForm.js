export const TOURNAMENT_FORMATS = Object.freeze([
  { value: 'single_elimination', label: 'singleElimination' },
  { value: 'double_elimination', label: 'doubleElimination' },
  { value: 'round_robin', label: 'roundRobin' },
]);

export const DISCIPLINE_LABEL_KEYS = Object.freeze({
  '8-Ball (Eight Ball)': 'eightBall',
  '8-Ball': 'eightBall',
  '9-Ball': 'nineBall',
  '10-Ball': 'tenBall',
  '7-Ball': 'sevenBall',
  '14.1 Continuous (Straight Pool)': 'fourteenOneContinuous',
  'Straight Pool (14.1 Continuous)': 'fourteenOneContinuous',
  'Straight Pool': 'fourteenOneContinuous',
  'One-Pocket': 'onePocket',
  'One Pocket': 'onePocket',
  'Bank Pool': 'bankPool',
  Blackball: 'blackball',
  Heyball: 'heyball',
  'Chinese 8-Ball': 'heyball',
  'Chinese 8-Ball (Heyball)': 'heyball',
  Snooker: 'fifteenRedSnooker',
  '15-Red Snooker': 'fifteenRedSnooker',
  '15-Reds Snooker': 'fifteenRedSnooker',
  '6-Red Snooker': 'sixRedsSnooker',
  '6-Reds Snooker': 'sixRedsSnooker',
  'Six Reds Snooker': 'sixRedsSnooker',
  '10-Red Snooker': 'tenRedSnooker',
  '10-Reds Snooker': 'tenRedSnooker',
  'Ten Reds Snooker': 'tenRedSnooker',
  'Shoot-Out Snooker': 'snookerShootout',
  'Snooker Shoot-Out': 'snookerShootout',
  'Snooker Shootout': 'snookerShootout',
});

export const RULESETS_BY_GAME_TYPE = Object.freeze({
  Pool: ['World Pool Rules', 'International Rules', 'Custom Rules'],
  Snooker: ['World Snooker Rules', 'Custom Rules'],
});
export const RULESET_LABEL_KEYS = Object.freeze({
  'World Pool Rules': 'worldPoolRules',
  'International Rules': 'internationalRules',
  'World Snooker Rules': 'worldSnookerRules',
  'Custom Rules': 'customRules',
});

export function normalizeSocialLinks(value) {
  if (!Array.isArray(value)) return { website: '', facebook: '', instagram: '', youtube: '', ...(value || {}) };
  const links = { website: '', facebook: '', instagram: '', youtube: '' };
  value.filter(Boolean).forEach((url) => {
    const host = String(url).toLowerCase();
    const key = ['facebook', 'instagram', 'youtube'].find((platform) => host.includes(platform));
    if (key) links[key] = url;
    else if (!links.website) links.website = url;
  });
  return links;
}

export function normalizeRegistrationType(value) {
  if (['open', 'invite_only'].includes(value)) return value;
  if (['Invite Only', 'Invite Only Registration', 'invite-only'].includes(value)) return 'invite_only';
  return 'open';
}

export function normalizeBreakFormat(value) {
  const normalized = String(value || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (['alternate_break', 'alternate'].includes(normalized)) return 'alternate_break';
  if (['winner_break', 'standard_break', 'standard'].includes(normalized)) return 'winner_break';
  return '';
}

export function breakFormatLabelKey(value) {
  const normalized = normalizeBreakFormat(value);
  if (normalized === 'alternate_break') return 'alternateBreak';
  if (normalized === 'winner_break') return 'winnerBreak';
  return '';
}

export function normalizeTournamentFormat(value, fallback) {
  const legacy = {
    'Single Elimination': 'single_elimination',
    'Double Elimination': 'double_elimination',
    'Round Robin': 'round_robin',
  };
  const format = legacy[value] || value;
  if (TOURNAMENT_FORMATS.some((option) => option.value === format)) return format;
  const fallbackFormat = legacy[fallback] || fallback;
  return TOURNAMENT_FORMATS.some((option) => option.value === fallbackFormat) ? fallbackFormat : 'single_elimination';
}

export function roundRobinRoundCount(playerCount) {
  const players = Math.max(2, Math.floor(Number(playerCount) || 2));
  return String(players - 1);
}

export function normalizeCompetitionDraft(type, draft = {}) {
  const competition = { ...draft, type };
  const basic = { ...(draft.basic || {}) };
  competition.basic = basic;
  if (type === 'tournament') {
    basic.tags = Array.isArray(basic.tags) ? basic.tags : Array.isArray(draft.additional?.tags) ? draft.additional.tags : [];
    basic.country = basic.country ?? draft.dateVenue?.country ?? '';
    basic.city = basic.city ?? draft.dateVenue?.city ?? '';
    basic.visibility = basic.visibility ?? draft.additional?.visibility ?? 'Visible to everyone';
    basic.approvalRequired = basic.approvalRequired ?? draft.additional?.approvalRequired ?? true;
    const game = { ...(draft.gameFormat || {}) };
    game.format = normalizeTournamentFormat(game.format, game.bracket);
    game.maxPlayers = game.maxPlayers ?? game.players ?? '';
    game.winConditionType = game.winConditionType ?? game.win_condition_type ?? (game.bestOf != null || game.best_of != null ? 'best_of' : 'race_to');
    game.bestOf = game.bestOf ?? game.best_of ?? '';
    if (game.format === 'round_robin') game.rounds = roundRobinRoundCount(game.maxPlayers);
    game.pointsSystem = game.pointsSystem ?? 'Win = 3, Draw = 1, Loss = 0';
    game.handicap = game.handicap ?? Boolean(game.handicapAvailable);
    game.breakFormat = normalizeBreakFormat(game.breakFormat);
    game.acceptedPaymentMethods = Array.isArray(game.acceptedPaymentMethods) ? game.acceptedPaymentMethods : (Array.isArray(draft.accepted_payment_methods) ? draft.accepted_payment_methods : []);
    delete game.bracket;
    delete game.players;
    delete game.pairing;
    delete game.handicapAvailable;
    competition.gameFormat = game;
    const schedule = { ...(draft.dateVenue || {}) };
    schedule.registrationStartDate = schedule.registrationStartDate ?? schedule.registrationOpens ?? '';
    schedule.registrationDeadline = schedule.registrationDeadline ?? schedule.deadline ?? schedule.registrationCloses ?? '';
    schedule.checkInTime = schedule.checkInTime ?? schedule.checkIn ?? '';
    schedule.firstMatchTime = schedule.firstMatchTime ?? schedule.firstMatch ?? '';
    schedule.estimatedMatchValue = schedule.estimatedMatchValue ?? schedule.estimated_match_value ?? '';
    schedule.estimatedMatchType = schedule.estimatedMatchType ?? schedule.estimated_match_type ?? '';
    delete schedule.deadline;
    delete schedule.registrationOpens;
    delete schedule.registrationCloses;
    delete schedule.checkIn;
    delete schedule.firstMatch;
    competition.dateVenue = schedule;
    const additional = { ...(draft.additional || {}) };
    additional.playerRequirements = additional.playerRequirements ?? additional.requirements ?? '';
    additional.contactEmail = additional.contactEmail ?? additional.email ?? '';
    additional.whatsapp = additional.whatsapp ?? '';
    additional.supportContact = additional.supportContact ?? additional.support ?? '';
    additional.welcomeMessage = additional.welcomeMessage ?? '';
    additional.socialLinks = additional.socialLinks ?? [];
    additional.documents = additional.documents ?? [];
    additional.refundPolicy = additional.refundPolicy ?? 'Standard refund policy';
    additional.prizeNotes = additional.prizeNotes ?? additional.prizeNote ?? '';
    additional.rules = String(additional.rules ?? additional.rulesSummary ?? '').slice(0, 5000);
    delete additional.requirements;
    delete additional.email;
    delete additional.support;
    delete additional.prizeNote;
    delete additional.tags;
    delete additional.rulesSummary;
    competition.additional = additional;
    delete competition.additional.visibility;
    delete competition.additional.approvalRequired;
  } else if (type === 'league') {
    const format = { ...(draft.format || {}) };
    basic.tags = Array.isArray(basic.tags) ? basic.tags : Array.isArray(draft.additional?.tags) ? draft.additional.tags : [];
    basic.city = basic.city ?? draft.venues?.find((venue) => venue?.primary)?.city ?? '';
    basic.visibility = basic.visibility ?? draft.additional?.visibility ?? 'Public';
    basic.approvalRequired = basic.approvalRequired ?? draft.additional?.approvalRequired ?? format.approvalRequired ?? format.joinApproval !== 'Automatic approval';
    delete format.approvalRequired;
    delete format.joinApproval;
    format.format = 'round_robin';
    format.gameType = format.gameType === 'Blackball' ? 'Pool' : (format.gameType || 'Pool');
    format.discipline = format.discipline || (draft.format?.gameType === 'Blackball' ? 'Blackball' : '8-Ball (Eight Ball)');
    format.maxPlayers = format.maxPlayers ?? format.playersPerDivision ?? 8;
    format.winConditionType = format.winConditionType ?? format.win_condition_type ?? (format.bestOf != null || format.best_of != null ? 'best_of' : 'race_to');
    format.bestOf = format.bestOf ?? format.best_of ?? '';
    format.rounds = roundRobinRoundCount(format.maxPlayers);
    format.handicap = format.handicap ?? false;
    format.division = format.division ?? 'All Levels';
    format.breakFormat = format.breakFormat == null || format.breakFormat === ''
      ? 'winner_break'
      : normalizeBreakFormat(format.breakFormat);
    format.acceptedPaymentMethods = Array.isArray(format.acceptedPaymentMethods) ? format.acceptedPaymentMethods : (Array.isArray(draft.accepted_payment_methods) ? draft.accepted_payment_methods : []);
    format.registrationType = format.registrationType ?? 'Open Registration';
    delete format.leagueFormat;
    delete format.playoffs;
    competition.format = format;
    const schedule = { ...(draft.schedule || {}) };
    schedule.seasonName = schedule.seasonName ?? schedule.name ?? '';
    schedule.registrationStartDate = schedule.registrationStartDate ?? schedule.registrationOpens ?? '';
    schedule.registrationDeadline = schedule.registrationDeadline ?? schedule.registrationCloses ?? '';
    schedule.checkInTime = schedule.checkInTime ?? '';
    schedule.firstMatchTime = schedule.firstMatchTime ?? schedule.matchStartTime ?? '';
    schedule.estimatedMatchValue = schedule.estimatedMatchValue ?? schedule.estimated_match_value ?? '';
    schedule.estimatedMatchType = schedule.estimatedMatchType ?? schedule.estimated_match_type ?? '';
    schedule.lastMatchTime = schedule.lastMatchTime ?? '';
    schedule.checkoutTime = schedule.checkoutTime ?? '';
    schedule.matchFrequency = schedule.matchFrequency ?? schedule.frequency ?? '';
    delete schedule.name;
    delete schedule.registrationOpens;
    delete schedule.registrationCloses;
    delete schedule.matchStartTime;
    delete schedule.frequency;
    competition.schedule = schedule;
    const additional = { ...(draft.additional || {}) };
    basic.cover = basic.cover ?? additional.cover ?? basic.logo ?? '';
    basic.coverCrop = basic.coverCrop ?? additional.coverCrop;
    delete additional.cover;
    delete additional.coverCrop;
    additional.contactEmail = additional.contactEmail ?? additional.email ?? '';
    additional.whatsapp = additional.whatsapp ?? '';
    additional.playerRequirements = additional.playerRequirements ?? '';
    additional.supportContact = additional.supportContact ?? '';
    additional.streamUrl = additional.streamUrl ?? '';
    additional.socialLinks = additional.socialLinks ?? [];
    additional.documents = additional.documents ?? [];
    additional.refundPolicy = additional.refundPolicy ?? 'Standard refund policy';
    const legacyRules = [additional.rules, additional.rulesSummary, format.rulesSummary, format.rules]
      .map((value) => String(value ?? '').trim()).filter(Boolean);
    additional.rules = [...new Set(legacyRules)].join('\n\n').slice(0, 5000);
    additional.prizeNotes = additional.prizeNotes ?? additional.prizeNote ?? '';
    delete additional.banner;
    delete additional.email;
    delete additional.prizeNote;
    delete additional.tags;
    delete additional.rulesSummary;
    delete additional.approvalRequired;
    competition.additional = additional;
    delete format.rules;
    delete format.rulesSummary;
  }
  return competition;
}

// Adapter for the Competition request shape. Organizer ID remains server-owned
// until the authenticated organizer identity is available as an ID.
export function toCompetitionContract(type, draft = {}) {
  const basic = draft.basic || {};
  const game = type === 'league' ? (draft.format || {}) : (draft.gameFormat || {});
  const schedule = type === 'league' ? (draft.schedule || {}) : (draft.dateVenue || {});
  const additional = draft.additional || {};
  const format = type === 'league' ? 'round_robin' : normalizeTournamentFormat(game.format, game.bracket);
  const winConditionType = game.winConditionType ?? game.win_condition_type
    ?? (game.bestOf != null || game.best_of != null ? 'best_of' : 'race_to');
  const raceTo = game.raceTo ?? game.race_to;
  const bestOf = game.bestOf ?? game.best_of;
  const scoringOptions = game.scoringOptions || game.scoring_options || {};
  const profile = game.scoringProfile || {};
  const selectedRackVariant = scoringOptions.rackVariant ?? scoringOptions.rack_variant ?? profile.rack_variant;
  const defaultUnitTarget = profile.rack_variant
    ? (selectedRackVariant === 'full_15_ball' ? 8 : 5)
    : Number(profile.unit_target) || 5;
  const serializedScoringOptions = profile.result_entry === 'manual_unit_points'
    ? {
      unit_target: Number(scoringOptions.unitTarget ?? scoringOptions.unit_target ?? defaultUnitTarget),
      ...(profile.rack_variant ? { rack_variant: selectedRackVariant } : {}),
    }
    : null;
  return {
    type,
    organizer_id: basic.organizerId || null,
    name: basic.name || '',
    description: basic.description || '',
    country: basic.country || '',
    city: basic.city || '',
    cover: basic.cover || additional.cover || basic.logo || '',
    visibility: ({ Public: 'public', 'Visible to everyone': 'public', Unlisted: 'unlisted', Private: 'private' })[basic.visibility ?? additional.visibility] || 'public',
    status: basic.status || 'draft',
    tags: basic.tags || additional.tags || [],
    game_type: game.gameType || '',
    discipline: game.discipline || '',
    ruleset: game.ruleset || '',
    ...(serializedScoringOptions ? { scoring_options: serializedScoringOptions } : {}),
    format,
    win_condition_type: winConditionType,
    race_to: winConditionType === 'race_to' ? (raceTo === '' || raceTo == null ? null : Number(raceTo)) : null,
    best_of: winConditionType === 'best_of' ? (bestOf === '' || bestOf == null ? null : Number(bestOf)) : null,
    rounds: format === 'round_robin' ? Number(roundRobinRoundCount(game.maxPlayers ?? game.players)) : Number(game.rounds) || 0,
    points_system: format === 'round_robin' ? (game.pointsSystem || '') : null,
    handicap: Boolean(game.handicap ?? game.handicapAvailable),
    division: game.division || '',
    break_format: normalizeBreakFormat(game.breakFormat),
    max_players: Number(game.maxPlayers ?? game.players) || 0,
    start_date: schedule.startDate || '',
    end_date: schedule.endDate || '',
    registration_start_date: schedule.registrationStartDate ?? schedule.registrationOpens ?? '',
    registration_deadline: schedule.registrationDeadline ?? schedule.deadline ?? schedule.registrationCloses ?? '',
    timezone: schedule.timezone || '',
    estimated_match_value: schedule.estimatedMatchValue === '' || schedule.estimatedMatchValue == null ? null : Number(schedule.estimatedMatchValue),
    estimated_match_type: schedule.estimatedMatchType || null,
    check_in_time: schedule.checkInTime ?? schedule.checkIn ?? '',
    first_match_time: schedule.firstMatchTime ?? schedule.firstMatch ?? schedule.matchStartTime ?? '',
    last_match_time: schedule.lastMatchTime || '',
    checkout_time: schedule.checkoutTime || '',
    registration_type: normalizeRegistrationType(game.registrationType ?? game.registration),
    approval_required: Boolean(basic.approvalRequired ?? additional.approvalRequired ?? game.approvalRequired),
    entry_fee: Number(game.entryFee) || 0,
    accepted_payment_methods: Array.isArray(game.acceptedPaymentMethods) ? [...game.acceptedPaymentMethods] : [],
    prize_pool: Number(game.prizePool ?? game.prizeFund) || 0,
    prize_notes: additional.prizeNotes ?? additional.prizeNote ?? game.prizeNotes ?? '',
    refund_policy: additional.refundPolicy || '',
    player_requirements: additional.playerRequirements ?? additional.requirements ?? game.playerRequirements ?? '',
    rules: additional.rules ?? game.rules ?? game.rulesSummary ?? '',
    dress_type: additional.dressType ?? additional.dressCode ?? '',
    welcome_message: additional.welcomeMessage || '',
    contact_email: additional.contactEmail ?? additional.email ?? '',
    whatsapp: additional.whatsapp ?? '',
    support_contact: additional.supportContact ?? additional.support ?? '',
    stream_url: additional.streamUrl || '',
    social_links: additional.socialLinks || [],
    documents: additional.documents || [],
    venues: type === 'league' ? (draft.venues || []) : (schedule.venueIds || []),
    ...(type === 'league' ? {
      season_name: schedule.seasonName ?? schedule.name ?? '',
      match_days: schedule.matchDays || [],
      match_frequency: schedule.matchFrequency ?? schedule.frequency ?? '',
      break_weeks: Number(schedule.breakWeeks) || 0,
    } : {}),
  };
}
