import assert from 'node:assert/strict';
import test from 'node:test';
import {
  effectiveSubscription,
  formatPackageDuration,
  formatPackageLimit,
  formatPackagePrice,
  organizerCanShareScoreboard,
  packageMultipleDevicesAvailability,
} from './organizerPackages.js';

const packages = [
  { group_key: 'individual', price: '9.99', currency: 'USD', duration_unit: 'days', duration_value: 1 },
  { group_key: 'club_venue', price: '19.99', currency: 'USD', duration_unit: 'months', duration_value: 3 },
];

test('formats package prices using the API currency and active locale', () => {
  assert.equal(formatPackagePrice(packages[0], 'en-US'), '$9.99');
  assert.match(formatPackagePrice({ price: '19.99', currency: 'USD' }, 'ar'), /19\.99|١٩٫٩٩/);
  assert.equal(formatPackagePrice({ price: '19.99', currency: '' }), '19.99');
  assert.equal(formatPackagePrice({ price: null, currency: 'USD' }), '');
});

test('formats duration singulars, plurals, and unspecified values', () => {
  const translate = (key, values) => values ? `${key}:${values.count}` : key;
  assert.equal(formatPackageDuration(packages[0], translate, 'en'), 'upgrade.duration.day.one:1');
  assert.equal(formatPackageDuration(packages[1], translate, 'en'), 'upgrade.duration.month.other:3');
  assert.equal(formatPackageDuration({ duration_value: null, duration_unit: 'years' }, translate), 'upgrade.notSpecified');
});

test('preserves explicit zero limits and treats only null as not specified', () => {
  assert.equal(formatPackageLimit(0, 'en', 'Not specified'), '0');
  assert.equal(formatPackageLimit(null, 'en', 'Not specified'), 'Not specified');
});

test('reads multiple-device package availability only from explicit catalog booleans', () => {
  assert.equal(packageMultipleDevicesAvailability({ allow_multiple_scoreboard_devices: true }), 'included');
  assert.equal(packageMultipleDevicesAvailability({ allow_multiple_scoreboard_devices: false }), 'notIncluded');
  assert.equal(packageMultipleDevicesAvailability({ allow_multiple_scoreboard_devices: 'false' }), 'unknown');
  assert.equal(packageMultipleDevicesAvailability({ allow_multiple_scoreboard_devices: 1 }), 'unknown');
  assert.equal(packageMultipleDevicesAvailability({}), 'unknown');
  assert.equal(packageMultipleDevicesAvailability(null), 'unknown');
});


test('selects a current subscription only when one has a valid effective window', () => {
  const now = Date.parse('2026-11-14T12:00:00Z');
  const active = { id: 1, status: 'active', started_at: null, expires_at: null, number_of_competitions: null };
  const future = { id: 2, status: 'trialing', started_at: '2026-11-15T00:00:00Z', expires_at: null };
  const expired = { id: 3, status: 'active', started_at: null, expires_at: '2026-11-14T12:00:00Z' };
  assert.equal(effectiveSubscription([active, future, expired], now), active);
  assert.equal(effectiveSubscription([active, { ...active, id: 4 }], now), null);
  assert.equal(effectiveSubscription([{ ...active, started_at: 'invalid' }], now), null);
  assert.equal(effectiveSubscription([active, { ...active, id: 4, started_at: 'invalid' }], now), null);
});

const sharingContext = {
  subscriptionsLoaded: true,
  subscriptionsLoading: false,
  subscriptionsError: null,
  isAuthenticated: true,
  isOrganizer: true,
  currentOrganizerId: 42,
  matchOrganizerId: 42,
  now: Date.parse('2026-11-23T12:00:00Z'),
};

test('shows QR sharing only for an effective subscription snapshot that explicitly allows it', () => {
  const active = { id: 1, organizer_id: 42, status: 'active', started_at: null, expires_at: null };
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [{ ...active, allow_multiple_scoreboard_devices: true }] }), true);
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [{ ...active, allow_multiple_scoreboard_devices: false }] }), false);
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [{ ...active, allow_multiple_scoreboard_devices: 1 }] }), false);
});

test('keeps the action hidden until subscription state is resolved and on load errors', () => {
  const active = { id: 1, organizer_id: 42, status: 'active', allow_multiple_scoreboard_devices: true };
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [active], subscriptionsLoaded: false }), false);
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [active], subscriptionsLoading: true }), false);
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [active], subscriptionsError: { message: 'offline' } }), false);
});

test('uses only the effective subscription for the match organizer', () => {
  const otherOrganizer = { id: 10, organizer_id: 7, status: 'active', allow_multiple_scoreboard_devices: true };
  const currentOrganizerFalse = { id: 11, organizer_id: 42, status: 'active', allow_multiple_scoreboard_devices: false };
  const currentOrganizerTrue = { ...currentOrganizerFalse, id: 12, allow_multiple_scoreboard_devices: true };
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [otherOrganizer, currentOrganizerFalse] }), false);
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [otherOrganizer, currentOrganizerTrue] }), true);
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [currentOrganizerTrue], currentOrganizerId: 7 }), false);
});

test('expired, future, replaced, and ambiguous subscriptions do not grant sharing', () => {
  const managed = { organizer_id: 42, allow_multiple_scoreboard_devices: true, number_of_competitions: 4 };
  const expired = { ...managed, id: 1, status: 'active', expires_at: '2026-11-23T12:00:00Z' };
  const future = { ...managed, id: 2, status: 'trialing', started_at: '2026-11-24T00:00:00Z' };
  const replaced = { ...managed, id: 3, status: 'replaced' };
  const current = { ...managed, id: 4, status: 'active' };
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [expired] }), false);
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [future] }), false);
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [replaced] }), false);
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [current, { ...current, id: 5 }] }), false);
});

test('does not use package catalog values in place of the subscription snapshot', () => {
  const active = {
    id: 1,
    organizer_id: 42,
    status: 'active',
    allow_multiple_scoreboard_devices: false,
    subscription_package: { allow_multiple_scoreboard_devices: true },
  };
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [active] }), false);
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [{ ...active, allow_multiple_scoreboard_devices: undefined }] }), false);
});

test('preserves legacy sharing only when the account has no subscription history', () => {
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [] }), true);
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [{ organizer_id: 7, status: 'active' }] }), false);
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [{ organizer_id: 42, status: 'expired' }] }), false);
  assert.equal(organizerCanShareScoreboard({ ...sharingContext, subscriptions: [], currentOrganizerId: null }), false);
});
