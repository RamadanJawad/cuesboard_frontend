export const ORGANIZER_PACKAGE_GROUPS = Object.freeze([
  { key: 'individual', fallbackKey: 'individuals' },
  { key: 'club_venue', fallbackKey: 'clubsAndVenues' },
  { key: 'national_regional', fallbackKey: 'nationalAndRegional' },
  { key: 'international', fallbackKey: 'international' },
]);

export function replaceCueArenaBrand(value) {
  return typeof value === 'string' ? value.replace(/CueArena/gi, 'Cuesboard') : value;
}

export function formatPackagePrice(packageItem, locale = 'en') {
  if (packageItem?.price === null || packageItem?.price === undefined || packageItem?.price === '') return '';
  const amount = Number(packageItem?.price);
  const currency = typeof packageItem?.currency === 'string' ? packageItem.currency.trim() : '';
  if (!Number.isFinite(amount) || !currency) {
    return [packageItem?.price, currency].filter((value) => value !== null && value !== undefined && value !== '').join(' ');
  }
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
  } catch {
    return `${packageItem.price} ${currency}`;
  }
}

export function formatPackageDuration(packageItem, translate, locale = 'en') {
  const rawValue = packageItem?.duration_value;
  const unit = String(packageItem?.duration_unit || '').toLowerCase().replace(/s$/, '');
  if (rawValue === null || rawValue === undefined || rawValue === '' || !unit) {
    return translate('upgrade.notSpecified');
  }

  const value = Number(rawValue);
  if (!Number.isFinite(value)) return translate('upgrade.notSpecified');
  if (!['day', 'month', 'year'].includes(unit)) {
    return `${new Intl.NumberFormat(locale).format(value)} ${packageItem.duration_unit}`;
  }

  const pluralForm = new Intl.PluralRules(locale).select(value);
  const number = new Intl.NumberFormat(locale).format(value);
  return translate(`upgrade.duration.${unit}.${pluralForm}`, { count: number });
}

export function formatPackageLimit(value, locale = 'en', notSpecified = 'Not specified') {
  if (value === null || value === undefined) return notSpecified;
  const number = Number(value);
  return Number.isFinite(number) ? new Intl.NumberFormat(locale).format(number) : notSpecified;
}

export function packageMultipleDevicesAvailability(packageItem) {
  if (packageItem?.allow_multiple_scoreboard_devices === true) return 'included';
  if (packageItem?.allow_multiple_scoreboard_devices === false) return 'notIncluded';
  return 'unknown';
}

// The backend defines an effective subscription by status and its time window.
export function effectiveSubscription(subscriptions, now = Date.now()) {
  let uncertain = false;
  const effective = subscriptions.filter((item) => {
    if (!['active', 'trialing'].includes(item.status)) return false;
    const start = item.started_at == null ? null : Date.parse(item.started_at);
    const end = item.expires_at == null ? null : Date.parse(item.expires_at);
    if ((start !== null && !Number.isFinite(start)) || (end !== null && !Number.isFinite(end))) { uncertain = true; return false; }
    return (start === null || start <= now) && (end === null || end > now);
  });
  return !uncertain && effective.length === 1 ? effective[0] : null;
}

export function organizerCanShareScoreboard({
  subscriptions,
  subscriptionsLoaded,
  subscriptionsLoading,
  subscriptionsError,
  isAuthenticated,
  isOrganizer,
  currentOrganizerId,
  matchOrganizerId,
  now = Date.now(),
} = {}) {
  if (!isAuthenticated || !isOrganizer || currentOrganizerId == null || matchOrganizerId == null
    || String(currentOrganizerId) !== String(matchOrganizerId)
    || !subscriptionsLoaded || subscriptionsLoading || subscriptionsError) return false;

  const history = Array.isArray(subscriptions) ? subscriptions : [];
  const organizerHistory = history.filter((item) => item?.organizer_id != null
    && String(item.organizer_id) === String(matchOrganizerId));

  // Organizers without any subscription history retain the existing legacy UI access.
  // A different organizer's subscription or an expired/replaced record is not legacy access.
  if (!organizerHistory.length) return history.length === 0;

  const selected = effectiveSubscription(organizerHistory, now);
  return selected?.allow_multiple_scoreboard_devices === true;
}
