const eligibilityMessages = [
  ['playerProfileRequired', 'active Player profile is required'],
  ['registrationClosed', 'no longer accepting registrations'],
  ['matchesGenerated', 'matches have already been generated'],
  ['fixturesGenerated', 'fixtures have been generated'],
  ['competitionUnavailable', 'competition is not available'],
  ['registrationNotConfigured', 'not configured for registration'],
  ['invitationRequired', 'invitation is required'],
  ['registrationNotOpened', 'has not opened yet'],
  ['registrationDeadlinePassed', 'deadline has passed'],
  ['alreadyRegistered', 'already have an active registration'],
  ['invalidEntryFee', 'invalid entry fee'],
  ['paymentCurrencyMissing', 'missing its payment currency'],
  ['capacityReached', 'reached its player capacity'],
];

export function registrationEligibilityKey(reason = '') {
  const normalized = String(reason).toLocaleLowerCase();
  return eligibilityMessages.find(([, fragment]) => normalized.includes(fragment))?.[0] || '';
}

export function registrationEligibilityMessage(reason, t) {
  const key = registrationEligibilityKey(reason);
  return key ? t(`registrationEligibility.${key}`) : '';
}

export function canRequestCompetitionRegistration({
  registrationType = '',
  eligibility = null,
  eligibilityProvided = false,
  baselineEligible = true,
} = {}) {
  const type = String(registrationType || '').toLocaleLowerCase();
  if (type === 'invite_only') return eligibility?.can_request === true;
  if (!baselineEligible) return false;
  if (eligibilityProvided) return eligibility?.can_request === true;
  return true;
}
