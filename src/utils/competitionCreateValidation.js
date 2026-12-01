import { RULESETS_BY_GAME_TYPE, TOURNAMENT_FORMATS } from '../constants/competitionForm.js';
import { isIso4217CurrencyCode } from '../constants/currencies.js';
import { isDisciplineSelectionSupported } from './competitionDisciplines.js';
import { defaultScoringOptions, findCatalogDiscipline } from './competitionScoringProfiles.js';

const hasValue = (value) => value !== undefined && value !== null && String(value).trim() !== '';
const validImage = (file) => {
  if (typeof File === 'undefined' || !(file instanceof File)) return false;
  return ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
    && file.size <= 5 * 1024 * 1024;
};

export function validateCompetitionCreate(draft, type, availableVenues = [], {
  allowExistingCover = false,
  supportedDisciplines = [],
  allowUnchangedExistingDiscipline = false,
  creationMode = 'normal',
} = {}) {
  const errors = {};
  const add = (field, message) => { errors[field] = message; };
  const basic = draft?.basic || {};
  const game = type === 'league' ? (draft?.format || {}) : (draft?.gameFormat || {});
  const schedule = type === 'league' ? (draft?.schedule || {}) : (draft?.dateVenue || {});
  const additional = draft?.additional || {};
  const quickCreate = creationMode === 'quick' && ['tournament', 'league'].includes(type);
  const set = (name, value, source = name) => { if (!hasValue(value)) add(source, `${name} is required.`); };

  ['name', 'description', 'countryId', 'city', ...(quickCreate ? [] : ['visibility'])].forEach((key) => set(key, basic[key], key === 'countryId' ? 'country_id' : key));
  if (!quickCreate && !['public', 'unlisted', 'private'].includes(({ 'Visible to everyone': 'public', Public: 'public', Unlisted: 'unlisted', Private: 'private' })[basic.visibility] || basic.visibility)) add('visibility', 'Choose a valid visibility.');
  if (!validImage(basic.coverFile) && !(allowExistingCover && hasValue(basic.cover))) {
    add('cover', 'Choose a JPG, JPEG, PNG, or WebP image up to 5 MB.');
  }

  set('game_type', game.gameType);
  if (!isDisciplineSelectionSupported(game.gameType, game.discipline, supportedDisciplines, {
    allowUnchangedExisting: allowUnchangedExistingDiscipline,
    originalGameType: game.originalGameType,
    originalDiscipline: game.originalDiscipline,
  })) add('discipline', 'Choose a discipline supported by the selected game type.');
  const discipline = findCatalogDiscipline(supportedDisciplines, game.gameType, game.discipline);
  const unchangedHistoricalSelection = allowUnchangedExistingDiscipline
    && game.gameType === game.originalGameType
    && game.discipline === game.originalDiscipline;
  const scoringProfile = discipline?.scoringProfile || game.scoringProfile || null;
  const allowedRulesets = discipline?.ruleset
    ? [discipline.ruleset]
    : (RULESETS_BY_GAME_TYPE[game.gameType] || []);
  if (!allowedRulesets.includes(game.ruleset) && !(unchangedHistoricalSelection && hasValue(game.ruleset))) add('ruleset', 'Choose a ruleset supported by the selected discipline.');
  const winConditionType = game.winConditionType || game.win_condition_type || 'race_to';
  if (!['race_to', 'best_of'].includes(winConditionType)) add('win_condition_type', 'Choose Race To or Best Of.');
  if (scoringProfile?.mode === 'point_based' && winConditionType !== 'race_to') add('win_condition_type', 'Point-based scoring requires a race-to-points target.');
  const winConditionField = winConditionType === 'best_of' ? 'best_of' : 'race_to';
  const winConditionValue = winConditionType === 'best_of' ? (game.bestOf ?? game.best_of) : game.raceTo;
  set(winConditionField, winConditionValue);
  if (hasValue(winConditionValue) && (!Number.isInteger(Number(winConditionValue)) || Number(winConditionValue) < 1 || Number(winConditionValue) > 4294967295)) {
    add(winConditionField, `${winConditionType === 'best_of' ? 'Best Of' : 'Race To'} must be a positive whole number within the supported range.`);
  }
  if (winConditionType === 'best_of' && hasValue(winConditionValue) && Number(winConditionValue) % 2 !== 1) add('best_of', 'Best Of must be an odd number.');
  const scoringOptions = game.scoringOptions || game.scoring_options || {};
  if (scoringProfile?.result_entry === 'manual_unit_points') {
    const defaults = defaultScoringOptions(scoringProfile);
    const target = scoringOptions.unitTarget ?? scoringOptions.unit_target ?? defaults.unitTarget;
    const rackVariant = scoringOptions.rackVariant ?? scoringOptions.rack_variant ?? defaults.rackVariant;
    if (!Number.isInteger(Number(target)) || Number(target) < 1 || Number(target) > 1000) {
      add('scoring_options.unit_target', 'Enter a unit target from 1 to 1000.');
    }
    if (scoringProfile.rack_variant && !['short_9_ball', 'full_15_ball'].includes(rackVariant)) {
      add('scoring_options.rack_variant', 'Choose a supported Bank Pool rack variant.');
    }
  } else if (Object.keys(scoringOptions).length) {
    add('scoring_options', 'Scoring options are not supported for the selected discipline.');
  }
  ['handicap', 'division', 'break_format', 'max_players'].forEach((key) => {
    const source = key === 'max_players' ? game.maxPlayers : game[key === 'break_format' ? 'breakFormat' : key];
    if (key === 'handicap' ? typeof source !== 'boolean' : !hasValue(source)) add(key, `${key.replaceAll('_', ' ')} is required.`);
  });
  if (Number(game.maxPlayers) < 2) add('max_players', 'At least two players are required.');
  if (!Number.isInteger(Number(game.maxPlayers))) add('max_players', 'Enter a whole number of players.');
  if (type === 'tournament') {
    if (!TOURNAMENT_FORMATS.some((item) => item.value === game.format)) add('format', 'Choose a valid tournament format.');
    if (['single_elimination', 'double_elimination'].includes(game.format) && Number(game.maxPlayers) % 2 !== 0) add('max_players', 'Use an even number of players for elimination formats.');
    if (game.format === 'round_robin') {
      set('rounds', game.rounds);
      set('points_system', game.pointsSystem);
    }
  } else {
    set('rounds', game.rounds);
    set('points_system', game.pointsSystem);
    set('season_name', schedule.seasonName);
    set('match_frequency', schedule.matchFrequency);
    set('break_weeks', schedule.breakWeeks);
    if (!Array.isArray(schedule.matchDays) || !schedule.matchDays.length) add('match_days', 'Choose at least one match day.');
    if (!['Daily', 'Weekly', 'Monthly'].includes(schedule.matchFrequency)) add('match_frequency', 'Choose a supported match frequency.');
    if ((schedule.matchDays || []).some((day) => !['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].includes(day))) add('match_days', 'Choose valid abbreviated match days.');
  }
  if (hasValue(game.rounds) && (!Number.isInteger(Number(game.rounds)) || Number(game.rounds) < 1)) add('rounds', 'Rounds must be a positive whole number.');
  if (hasValue(game.pointsSystem)) {
    const points = game.pointsSystem;
    const presetThree = points === 'Win = 3, Draw = 1, Loss = 0'
      || (typeof points === 'object' && Number(points.win) === 3 && Number(points.draw) === 1 && Number(points.loss) === 0);
    const presetTwo = points === 'Win = 2, Loss = 0'
      || (typeof points === 'object' && Number(points.win) === 2 && points.draw === undefined && Number(points.loss) === 0);
    if (!presetThree && !presetTwo) add('points_system', 'Choose one of the supported points presets.');
  }
  if (!quickCreate && game.registrationType !== 'open' && game.registrationType !== 'invite_only') add('registration_type', 'Choose open or invite only registration.');
  if (typeof basic.approvalRequired !== 'boolean') add('approval_required', 'Choose whether approval is required.');

  if (!quickCreate) {
    ['startDate', 'endDate', 'registrationStartDate', 'registrationDeadline', 'timezone', 'checkInTime', 'firstMatchTime', 'lastMatchTime', 'checkoutTime'].forEach((key) => {
      const backend = ({ startDate: 'start_date', endDate: 'end_date', registrationStartDate: 'registration_start_date', registrationDeadline: 'registration_deadline', checkInTime: 'check_in_time', firstMatchTime: 'first_match_time', lastMatchTime: 'last_match_time', checkoutTime: 'checkout_time' })[key] || key;
      set(backend, schedule[key], backend);
    });
    if (hasValue(schedule.registrationStartDate) && hasValue(schedule.registrationDeadline) && schedule.registrationDeadline < schedule.registrationStartDate) add('registration_deadline', 'Registration deadline must be on or after registration start.');
    if (hasValue(schedule.registrationDeadline) && hasValue(schedule.startDate) && schedule.startDate < schedule.registrationDeadline) add('start_date', 'Start date must be on or after registration deadline.');
    if (hasValue(schedule.startDate) && hasValue(schedule.endDate) && schedule.endDate < schedule.startDate) add('end_date', 'End date must be on or after start date.');
  }

  ['entryFee', 'prizePool', 'currency'].forEach((key) => set(({ entryFee: 'entry_fee', prizePool: 'prize_pool' })[key] || key, game[key]));
  const paymentMethods = game.acceptedPaymentMethods ?? draft?.accepted_payment_methods ?? [];
  const supportedPaymentMethods = ['online_payment_link', 'cash', 'bank_transfer'];
  if (Number(game.entryFee) > 0 && (!Array.isArray(paymentMethods) || paymentMethods.length === 0)) {
    add('accepted_payment_methods', 'Choose at least one payment method for a paid competition.');
  } else if (!Array.isArray(paymentMethods) || paymentMethods.some((method) => !supportedPaymentMethods.includes(method)) || new Set(paymentMethods).size !== paymentMethods.length) {
    add('accepted_payment_methods', 'Choose valid payment methods.');
  }
  if (hasValue(game.currency)) {
    if (!/^[A-Z]{3}$/.test(game.currency) || !isIso4217CurrencyCode(game.currency)) add('currency', 'Choose a valid ISO 4217 currency code.');
  }
  ['entryFee', 'prizePool'].forEach((key) => {
    if (hasValue(game[key]) && (!Number.isFinite(Number(game[key])) || Number(game[key]) < 0)) add(key === 'entryFee' ? 'entry_fee' : 'prize_pool', 'Enter an amount of zero or more.');
  });
  ['prizeNotes', 'refundPolicy', 'rules', 'dressType', 'welcomeMessage', 'contactEmail', 'supportContact']
    .filter((key) => !quickCreate || !['refundPolicy', 'dressType', 'contactEmail', 'supportContact', 'rules', 'welcomeMessage'].includes(key))
    .forEach((key) => {
    const backend = ({ prizeNotes: 'prize_notes', refundPolicy: 'refund_policy', dressType: 'dress_type', welcomeMessage: 'welcome_message', contactEmail: 'contact_email', supportContact: 'support_contact' })[key] || key;
    set(backend, key === 'prizeNotes' ? (game.prizeNotes ?? additional.prizeNotes) : additional[key]);
  });
  if (!quickCreate && hasValue(additional.contactEmail) && !/^.+@.+\..+$/.test(additional.contactEmail)) add('contact_email', 'Enter a valid contact email.');
  if (!quickCreate && (!Array.isArray(basic.tags) || basic.tags.filter((tag) => hasValue(tag)).length > 30)) add('tags', 'Use no more than 30 tags.');
  const documents = quickCreate ? [] : (additional.documents || []).filter((item) => item?.file);
  if (documents.length > 10) add('documents', 'Upload no more than 10 PDF files.');
  if (documents.some(({ file }) => !(/\.pdf$/i.test(file.name) || file.type === 'application/pdf') || file.size > 10 * 1024 * 1024)) add('documents', 'Each document must be a PDF up to 10 MB.');

  const venueIds = type === 'league'
    ? (draft?.venues || []).map((venue) => venue?.id).filter((id) => id !== undefined && id !== null && String(id).trim())
    : (schedule.venueIds || (schedule.venueId ? [schedule.venueId] : []));
  const primaryId = type === 'league'
    ? ((draft?.venues || []).find((venue) => venue?.primary)?.id ?? draft?.venues?.[0]?.id)
    : schedule.venueId;
  if (!venueIds.length) add('venues', 'Select at least one venue.');
  if (!hasValue(primaryId) || !venueIds.some((id) => String(id) === String(primaryId))) add('primary_venue_id', 'Choose a primary venue from the selected venues.');
  const allowedIds = new Set(availableVenues.filter((venue) => venue.active !== false).map((venue) => String(venue.id)));
  if (venueIds.some((id) => !allowedIds.has(String(id)))) add('venues', 'Select venues that belong to your organizer account.');
  return errors;
}
