export const LEAGUE_CREATION_MODES = Object.freeze({ QUICK: 'quick', NORMAL: 'normal' });

export const LEAGUE_WIZARD_STEP_KEYS = Object.freeze({
  // League-specific season cadence and venues remain part of both modes.
  [LEAGUE_CREATION_MODES.QUICK]: Object.freeze(['basic', 'game', 'schedule', 'venues', 'additional', 'review']),
  [LEAGUE_CREATION_MODES.NORMAL]: Object.freeze(['basic', 'game', 'schedule', 'venues', 'additional', 'review']),
});

export const QUICK_LEAGUE_EXCLUDED_FIELDS = Object.freeze({
  basic: Object.freeze(['visibility', 'tags']),
  format: Object.freeze(['registrationType']),
  schedule: Object.freeze([
    'registrationStartDate', 'registrationDeadline', 'startDate', 'endDate', 'timezone',
    'estimatedMatchValue', 'estimatedMatchType', 'checkInTime', 'firstMatchTime', 'lastMatchTime', 'checkoutTime',
  ]),
  additional: Object.freeze([
    'playerRequirements', 'streamUrl', 'supportContact', 'contactEmail', 'whatsapp', 'dressType', 'refundPolicy', 'documents',
    'rules', 'welcomeMessage',
  ]),
});

export const QUICK_LEAGUE_EXCLUDED_API_KEYS = Object.freeze([
  'visibility', 'tags', 'registration_type', 'registration_start_date', 'registration_deadline',
  'start_date', 'end_date', 'timezone', 'estimated_match_value', 'estimated_match_type',
  'check_in_time', 'first_match_time', 'last_match_time', 'checkout_time', 'player_requirements',
  'stream_url', 'support_contact', 'contact_email', 'whatsapp', 'dress_type', 'refund_policy', 'documents', 'rules', 'welcome_message',
]);

export function isValidLeagueCreationMode(value) {
  return value === LEAGUE_CREATION_MODES.QUICK || value === LEAGUE_CREATION_MODES.NORMAL;
}

export function normalizeLeagueCreationMode(value, editing = false) {
  if (editing) return LEAGUE_CREATION_MODES.NORMAL;
  return value === LEAGUE_CREATION_MODES.QUICK
    ? LEAGUE_CREATION_MODES.QUICK
    : LEAGUE_CREATION_MODES.NORMAL;
}

export function isQuickLeagueFieldExcluded(section, key, creationMode) {
  return creationMode === LEAGUE_CREATION_MODES.QUICK
    && QUICK_LEAGUE_EXCLUDED_FIELDS[section]?.includes(key) === true;
}

export function isQuickLeagueApiFieldExcluded(key, creationMode) {
  if (creationMode !== LEAGUE_CREATION_MODES.QUICK) return false;
  return String(key || '').split('.').some((segment) => QUICK_LEAGUE_EXCLUDED_API_KEYS.includes(segment));
}

export function hasQuickLeagueAdditionalReviewDetails(additional = {}) {
  const socialLinks = Array.isArray(additional.socialLinks)
    ? additional.socialLinks
    : Object.values(additional.socialLinks || {});
  return socialLinks.some((value) => String(value || '').trim());
}

export function getLeagueWizardStepKeys(creationMode) {
  return LEAGUE_WIZARD_STEP_KEYS[creationMode] || LEAGUE_WIZARD_STEP_KEYS.normal;
}
