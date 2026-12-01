export const TOURNAMENT_CREATION_MODES = Object.freeze({ QUICK: 'quick', NORMAL: 'normal' });

export const TOURNAMENT_WIZARD_STEP_KEYS = Object.freeze({
  [TOURNAMENT_CREATION_MODES.QUICK]: Object.freeze(['basic', 'game', 'venue', 'additional', 'review']),
  [TOURNAMENT_CREATION_MODES.NORMAL]: Object.freeze(['basic', 'game', 'date', 'venue', 'additional', 'review']),
});

export const QUICK_CREATE_EXCLUDED_FIELDS = Object.freeze({
  basic: Object.freeze(['visibility', 'tags']),
  gameFormat: Object.freeze(['registrationType']),
  dateVenue: Object.freeze([
    'registrationStartDate', 'registrationDeadline', 'startDate', 'endDate', 'timezone',
    'estimatedMatchValue', 'estimatedMatchType', 'checkInTime', 'firstMatchTime', 'lastMatchTime', 'checkoutTime',
  ]),
  additional: Object.freeze([
    'playerRequirements', 'streamUrl', 'supportContact', 'contactEmail', 'whatsapp', 'dressType', 'refundPolicy', 'documents',
    'rules', 'welcomeMessage',
  ]),
});

export const QUICK_CREATE_EXCLUDED_API_KEYS = Object.freeze([
  'visibility', 'tags', 'registration_type', 'registration_start_date', 'registration_deadline',
  'player_requirements', 'start_date', 'end_date', 'timezone', 'estimated_match_value', 'estimated_match_type',
  'check_in_time', 'first_match_time', 'last_match_time', 'checkout_time', 'stream_url', 'support_contact',
  'contact_email', 'whatsapp', 'dress_type', 'refund_policy', 'documents', 'rules', 'welcome_message',
]);

export function normalizeTournamentCreationMode(value) {
  return value === TOURNAMENT_CREATION_MODES.QUICK
    ? TOURNAMENT_CREATION_MODES.QUICK
    : TOURNAMENT_CREATION_MODES.NORMAL;
}

export function isQuickCreateFieldExcluded(section, key, creationMode) {
  return creationMode === TOURNAMENT_CREATION_MODES.QUICK
    && QUICK_CREATE_EXCLUDED_FIELDS[section]?.includes(key) === true;
}

export function isQuickCreateApiFieldExcluded(key, creationMode) {
  if (creationMode !== TOURNAMENT_CREATION_MODES.QUICK) return false;
  return String(key || '').split('.').some((segment) => QUICK_CREATE_EXCLUDED_API_KEYS.includes(segment));
}

export function getTournamentWizardStepKeys(creationMode) {
  return TOURNAMENT_WIZARD_STEP_KEYS[creationMode] || TOURNAMENT_WIZARD_STEP_KEYS.normal;
}

export function hasQuickTournamentAdditionalReviewDetails(additional = {}) {
  const socialLinks = Array.isArray(additional.socialLinks)
    ? additional.socialLinks
    : Object.values(additional.socialLinks || {});
  return [additional.organizerNotes, ...socialLinks]
    .some((value) => String(value || '').trim());
}

export function mapTournamentWizardStep(fromMode, toMode, currentStep) {
  const fromSteps = getTournamentWizardStepKeys(fromMode);
  const toSteps = getTournamentWizardStepKeys(toMode);
  const currentKey = fromSteps[Math.max(0, Math.min(fromSteps.length - 1, Number(currentStep) - 1))];
  const mapped = toSteps.indexOf(currentKey);
  return mapped < 0 ? Math.min(Number(currentStep) || 1, toSteps.length) : mapped + 1;
}
