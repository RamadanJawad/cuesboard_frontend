import test from 'node:test';
import assert from 'node:assert/strict';
import { joinLeagueService } from './joinLeague.service.js';

test('League registration summary preserves the competition currency and leaves unknown currency unset', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let currency = 'EGP';
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ success: 1, status: 1, data: {
      id: 44,
      type: 'league',
      name: 'Cairo League',
      format: 'round_robin',
      status: 'published',
      process_status: 'waiting_registration',
      registration_type: 'invite_only',
      entry_fee: '25.00',
      currency,
      approval_required: true,
    } }),
  });

  const withCurrency = await joinLeagueService.getRegistration(44);
  assert.equal(withCurrency.league.currency, 'EGP');
  assert.match(withCurrency.league.entryFeeLabel, /EGP|ج.م/);

  currency = null;
  const withoutCurrency = await joinLeagueService.getRegistration(44);
  assert.equal(withoutCurrency.league.currency, '');
  assert.doesNotMatch(withoutCurrency.league.entryFeeLabel, /GBP|USD/);
});
