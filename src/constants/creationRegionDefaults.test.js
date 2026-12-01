import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewLeagueDraft } from '../mocks/createLeague.mock.js';
import { createTournamentDraft } from '../mocks/createTournament.mock.js';
import { buildLeagueCompetitionForm } from '../services/modules/createLeague.service.js';
import { buildTournamentCompetitionForm } from '../services/modules/createTournament.service.js';
import en from '../i18n/locales/en.js';
import ar from '../i18n/locales/ar.js';
import { findDefaultCountry, resolveInitialCountry, resolveInitialTimeZone } from './defaultRegion.js';

const countries = [
  { id: 1, name: 'Egypt', iso2: 'EG', iso3: 'EGY' },
  { id: 672, name: 'Oman', iso2: 'OM', iso3: 'OMN' },
  { id: 44, name: 'United Kingdom', iso2: 'GB', iso3: 'GBR' },
];

test('fresh Tournament and League drafts are blank and use OMR for new currency selections', () => {
  assert.equal(createTournamentDraft.basic.country, '');
  assert.equal(createTournamentDraft.basic.countryId, '');
  assert.equal(createTournamentDraft.gameFormat.currency, 'OMR');
  assert.equal(createTournamentDraft.dateVenue.timezone, '');
  assert.equal(buildTournamentCompetitionForm({ gameFormat: createTournamentDraft.gameFormat }, 'draft').get('currency'), 'OMR');

  const league = createNewLeagueDraft();
  assert.equal(league.basic.country, '');
  assert.equal(league.basic.countryId, '');
  assert.equal(league.format.currency, 'OMR');
  assert.equal(league.schedule.timezone, '');
  assert.deepEqual(league.venues, []);
  assert.equal(buildLeagueCompetitionForm({ format: league.format }, 'draft').get('currency'), 'OMR');
});

test('Quick and Normal Tournament and League creation resolve Oman from the same country dataset', () => {
  const oman = findDefaultCountry(countries);
  assert.equal(oman.id, 672);

  for (const mode of ['quick', 'normal']) {
    const tournamentCountry = resolveInitialCountry(countries, createTournamentDraft.basic, {});
    const leagueCountry = resolveInitialCountry(countries, createNewLeagueDraft().basic, {});
    assert.equal(tournamentCountry.id, oman.id, `Tournament ${mode}`);
    assert.equal(leagueCountry.id, oman.id, `League ${mode}`);
  }
});

test('saved country, currency, and timezone values survive new-draft initialization', () => {
  assert.equal(resolveInitialCountry(countries, { countryId: '1', countryCode: 'EG', country: 'Egypt' }, {}).iso2, 'EG');
  assert.equal(resolveInitialCountry(countries, { countryId: '44', countryCode: 'GB', country: 'United Kingdom' }, {}).iso2, 'GB');
  assert.equal(resolveInitialTimeZone('Africa/Cairo', 'Asia/Muscat'), 'Africa/Cairo');
  assert.equal(resolveInitialTimeZone('', 'Europe/London'), 'Europe/London');
  assert.equal(resolveInitialTimeZone('', ''), 'Asia/Muscat');

  const savedTournament = { ...createTournamentDraft.gameFormat, currency: 'GBP' };
  const savedLeague = { ...createNewLeagueDraft().format, currency: 'EUR' };
  assert.equal(savedTournament.currency, 'GBP');
  assert.equal(savedLeague.currency, 'EUR');
  assert.equal(buildTournamentCompetitionForm({ gameFormat: savedTournament }, 'draft').get('currency'), 'GBP');
  assert.equal(buildLeagueCompetitionForm({ format: savedLeague }, 'draft').get('currency'), 'EUR');
});

test('English and Arabic home hero copy presents the global platform and keeps Oman profile defaults', () => {
  assert.equal(en.home.hero.eyebrow, 'THE GLOBAL PLATFORM FOR CUE SPORTS');
  assert.equal(en.home.hero.titleStart, 'Where Cue Sports');
  assert.equal(en.home.hero.titleAccent, 'Come Alive');
  assert.equal(en.home.hero.moreThanGame, 'Billiards\nBeyond Play');
  assert.equal(en.home.hero.findTournament, 'Explore Tournaments');
  assert.equal(ar.home.hero.eyebrow, 'المنصة العالمية لرياضات البلياردو');
  assert.match(ar.home.hero.titleStart, /رياضات البلياردو/);
  assert.match(ar.home.hero.titleAccent, /بالحياة/);
  assert.equal(ar.home.hero.moreThanGame, 'البلياردو\nأبعد من اللعب');
  assert.equal(ar.home.hero.findTournament, 'استكشف البطولات');
  assert.equal(en.organizer.editProfilePage.phonePlaceholder, '+968');
  assert.equal(ar.organizer.editProfilePage.phonePlaceholder, '+968');
  assert.equal(en.organizer.venueForm.phonePlaceholder, '+968');
  assert.equal(ar.organizer.venueForm.phonePlaceholder, '+968');
  assert.match(en.organizer.editProfilePage.timezoneSuggestedPlaceholder, /Suggested/);
  assert.match(ar.organizer.editProfilePage.timezoneSuggestedPlaceholder, /المقترح/);
  assert.match(en.organizer.editProfilePage.timezoneNotConfigured, /Asia\/Muscat/);
  assert.match(ar.organizer.editProfilePage.timezoneNotConfigured, /Asia\/Muscat/);
});
