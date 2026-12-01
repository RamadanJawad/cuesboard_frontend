import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_REGION, findDefaultCountry, resolveInitialCountry, resolveInitialTimeZone } from './defaultRegion.js';

const countryDataset = [
  { id: 1, name: 'Egypt', iso2: 'EG', iso3: 'EGY' },
  { id: 937, name: 'Oman', iso2: 'OM', iso3: 'OMN', flagEmoji: '🇴🇲' },
  { id: 44, name: 'United Kingdom', iso2: 'GB', iso3: 'GBR' },
];

test('Oman region defaults use the approved values', () => {
  assert.deepEqual(DEFAULT_REGION, {
    countryCode: 'OM', countryIso3: 'OMN', countryName: 'Oman', countryNameAr: 'سلطنة عُمان',
    phoneCode: '+968', currency: 'OMR', currencyName: 'Omani Rial', timezone: 'Asia/Muscat',
    city: 'Muscat', flagEmoji: '🇴🇲',
  });
});

test('Oman country ID resolves from the supplied country dataset', () => {
  assert.equal(findDefaultCountry(countryDataset).id, 937);
});

test('existing country selections and saved organizer preferences take priority over the platform default', () => {
  assert.equal(resolveInitialCountry(countryDataset, { countryCode: 'EG' }, { countryCode: 'GB' }).id, 1);
  assert.equal(resolveInitialCountry(countryDataset, {}, { countryCode: 'GB' }).id, 44);
  assert.equal(resolveInitialCountry(countryDataset, {}, {}).id, 937);
});

test('unknown existing country values are preserved instead of replaced by Oman', () => {
  assert.equal(resolveInitialCountry(countryDataset, { country: 'Unlisted Country' }), null);
});

test('new timezone suggestions preserve an existing value, prefer a saved organizer timezone, and otherwise use Oman', () => {
  assert.equal(resolveInitialTimeZone('Europe/London', ''), 'Europe/London');
  assert.equal(resolveInitialTimeZone('', 'Asia/Dubai'), 'Asia/Dubai');
  assert.equal(resolveInitialTimeZone('', ''), 'Asia/Muscat');
});
