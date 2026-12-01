<script setup>
import { breakFormatLabelKey } from '../../constants/competitionForm';
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import CompetitionSocialLinks from "../create-common/CompetitionSocialLinks.vue";
import CompetitionCoverField from "../create-common/CompetitionCoverField.vue";
import CompetitionTagsField from "../create-common/CompetitionTagsField.vue";
import CompetitionApprovalField from "../create-common/CompetitionApprovalField.vue";
import CompetitionRulesField from "../create-common/CompetitionRulesField.vue";
import { hasQuickLeagueAdditionalReviewDetails, isQuickLeagueFieldExcluded } from "../../utils/leagueCreationMode.js";
import CountrySelect from "../players/CountrySelect.vue";
import CurrencySelect from "../common/CurrencySelect.vue";
import AcceptedPaymentMethodsField from "../create-common/AcceptedPaymentMethodsField.vue";
import { useStore } from 'vuex';
import { DISCIPLINE_LABEL_KEYS, RULESET_LABEL_KEYS, RULESETS_BY_GAME_TYPE, roundRobinRoundCount } from "../../constants/competitionForm";
import { DEFAULT_REGION } from '../../constants/defaultRegion.js';
import { getTimeZoneGroups } from '../../constants/timeZones.js';
import { disciplinesForGameType, gameTypesFromCatalog } from "../../utils/competitionDisciplines";
import { defaultScoringOptions, findCatalogDiscipline, getDisciplineRulesets } from "../../utils/competitionScoringProfiles.js";
const props = defineProps({
  step: Number,
  stepCount: { type: Number, default: 6 },
  creationMode: { type: String, default: 'normal' },
  draft: Object,
  errors: { type: Object, default: () => ({}) },
  availableVenues: { type: Array, default: () => [] },
  countries: { type: Array, default: () => [] },
  countriesLoading: { type: Boolean, default: false },
  countriesError: { type: String, default: '' },
  venuesLoading: { type: Boolean, default: false },
  venuesError: { type: String, default: '' },
  disciplineCatalog: { type: Array, default: () => [] },
  catalogLoading: { type: Boolean, default: false },
  catalogError: { type: Boolean, default: false },
});
const emit = defineEmits(["update", "venues", "edit", "confirm", "cover-preview", "retry-catalog"]);
const { t, locale } = useI18n();
const store = useStore();
const quickCreate = computed(() => props.creationMode === 'quick');
const timeZoneGroups = getTimeZoneGroups();
const progressLabel = (step) => t('createLeagueWizardProgress.stepOf', { step, total: props.stepCount });
const failedVenueImages = ref(new Set());
const countryCode = computed({
  get() {
    if (props.draft.basic.countryCode) return props.draft.basic.countryCode;
    const countryName = String(props.draft.basic.country || '').trim().toLocaleLowerCase();
    return props.countries.find((country) => String(country.id) === String(props.draft.basic.countryId)
      || country.name.toLocaleLowerCase() === countryName
      || country.iso2.toLocaleLowerCase() === countryName)?.iso2 || '';
  },
  set(iso2) {
    const country = props.countries.find((item) => item.iso2 === iso2);
    emit('update', { section: 'basic', key: 'countryCode', value: country?.iso2 || '' });
    emit('update', { section: 'basic', key: 'countryId', value: country?.id == null ? '' : String(country.id) });
    emit('update', { section: 'basic', key: 'country', value: country?.name || '' });
    if (country?.iso2 === DEFAULT_REGION.countryCode && !String(props.draft.basic.city || '').trim()) {
      emit('update', { section: 'basic', key: 'city', value: DEFAULT_REGION.city });
    }
  },
});
function retryCountries() { store.dispatch('countries/fetch', { force: true }).catch(() => {}); }
const selectedVenueId = ref(props.draft.venues[0]?.id || null);
const venueOptions = computed(() => {
  const options = new Map(props.draft.venues.map((item) => [item.id, item]));
  props.availableVenues.filter((item) => item.active !== false).forEach((item) => {
    if (!options.has(item.id)) options.set(item.id, {
      ...item,
      tables: Number(item.tables ?? item.tableCount) || 0,
      description: item.description || item.notes || '',
      primary: false,
    });
  });
  return [...options.values()];
});
function frequencyLabel(value) {
  const key = { Weekly: 'weekly', Monthly: 'monthly', Daily: 'daily' }[value];
  return key ? t(`createLeagueUi.options.${key}`) : value;
}
const scheduleSummaryMatchNights = computed(() => {
  const days = Array.isArray(props.draft.schedule.matchDays) ? props.draft.schedule.matchDays.join(', ') : '';
  const frequency = frequencyLabel(props.draft.schedule.matchFrequency);
  const time = quickCreate.value ? '' : props.draft.schedule.firstMatchTime;
  return [days, frequency, time].filter(Boolean).join(' · ');
});
const scheduleSummaryRounds = computed(() => {
  const players = Number(props.draft.format.maxPlayers);
  const rounds = Number(props.draft.format.rounds);
  return Number.isInteger(players) && players > 1 && Number.isInteger(rounds) && rounds > 0 ? rounds : null;
});
function previewText(value, limit = 150) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (text.length <= limit) return text || '—';
  const boundary = text.lastIndexOf(' ', limit);
  return `${text.slice(0, boundary > limit * 0.65 ? boundary : limit).trimEnd()}…`;
}
function formatCurrency(value) {
  const amount = Number(value) || 0;
  const currency = props.draft.format.currency || DEFAULT_REGION.currency;
  try {
    return new Intl.NumberFormat(locale.value, { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}
const venue = computed(() => venueOptions.value.find((item) => item.id === selectedVenueId.value) || {});
function markVenueImageFailed(id) {
  failedVenueImages.value = new Set([...failedVenueImages.value, id]);
}
const gameTypes = computed(() => gameTypesFromCatalog(props.disciplineCatalog));
const disciplines = computed(() => disciplinesForGameType(props.disciplineCatalog, props.draft.format.gameType));
const hasUnlistedDiscipline = computed(() => Boolean(props.draft.format.discipline)
  && !disciplines.value.some((item) => item.name === props.draft.format.discipline));
const selectedDiscipline = computed(() => findCatalogDiscipline(props.disciplineCatalog, props.draft.format.gameType, props.draft.format.discipline));
const scoringProfile = computed(() => selectedDiscipline.value?.scoringProfile || props.draft.format.scoringProfile || null);
const rulesets = computed(() => getDisciplineRulesets(props.disciplineCatalog, props.draft.format.gameType, props.draft.format.discipline));
const pointBased = computed(() => scoringProfile.value?.mode === 'point_based');
const manualUnitPoints = computed(() => scoringProfile.value?.result_entry === 'manual_unit_points');
const shootOut = computed(() => scoringProfile.value?.mode === 'timed_frame');
const scoringOptions = computed(() => props.draft.format.scoringOptions || defaultScoringOptions(scoringProfile.value));
watch(selectedDiscipline, (item) => {
  if (item?.scoringProfile && !props.draft.format.scoringProfile) emit('update', { section: 'format', key: 'scoringProfile', value: item.scoringProfile });
}, { immediate: true });
function disciplineLabel(value) {
  const key = DISCIPLINE_LABEL_KEYS[value];
  return key ? t(`competitionDisciplines.${key}`) : String(value || '').replace(' (Eight Ball)', '');
}
function update(section, key, event) {
  const value = event?.target
    ? event.target.type === 'checkbox'
      ? event.target.checked
      : event.target.type === 'number'
        ? (event.target.value === '' ? '' : event.target.valueAsNumber)
        : event.target.value
    : event;
  emit("update", { section, key, value });
  if (section === 'format' && key === 'maxPlayers') {
    emit('update', { section: 'format', key: 'rounds', value: roundRobinRoundCount(value) });
  }
  if (section === 'format' && key === 'gameType') {
    const nextDisciplines = disciplinesForGameType(props.disciplineCatalog, value);
    const current = nextDisciplines.find((item) => item.name === props.draft.format.discipline);
    selectDiscipline(current || nextDisciplines[0]);
  }
}
function selectDiscipline(item) {
  if (!item) return;
  emit('update', { section: 'format', key: 'discipline', value: item.name });
  emit('update', { section: 'format', key: 'scoringProfile', value: item.scoringProfile || null });
  emit('update', { section: 'format', key: 'scoringOptions', value: defaultScoringOptions(item.scoringProfile) });
  emit('update', { section: 'format', key: 'ruleset', value: item.ruleset || RULESETS_BY_GAME_TYPE[item.gameType]?.[0] || '' });
  if (item.scoringProfile?.mode === 'point_based') {
    emit('update', { section: 'format', key: 'winConditionType', value: 'race_to' });
    emit('update', { section: 'format', key: 'raceTo', value: item.scoringProfile.default_target || 100 });
    emit('update', { section: 'format', key: 'bestOf', value: '' });
  }
}
function setScoringOption(key, value) {
  const next = { ...scoringOptions.value, [key]: value };
  if (key === 'rackVariant') next.unitTarget = value === 'full_15_ball' ? 8 : 5;
  emit('update', { section: 'format', key: 'scoringOptions', value: next });
}
function toggleVenue(item) {
  const isSelected = props.draft.venues.some((selected) => selected.id === item.id);
  let venues;
  if (isSelected) {
    venues = props.draft.venues.filter((selected) => selected.id !== item.id);
    if (venues.length && !venues.some((selected) => selected.primary)) {
      venues[0] = { ...venues[0], primary: true };
    }
    if (selectedVenueId.value === item.id) selectedVenueId.value = venues[0]?.id || null;
  } else {
    const next = {
      ...item,
      tables: Number(item.tables ?? item.tableCount) || 0,
      description: item.description || item.notes || '',
      primary: props.draft.venues.length === 0,
    };
    venues = [...props.draft.venues, next];
    selectedVenueId.value = item.id;
  }
  emit('venues', venues);
}
function removeDocument(id) {
  const document = props.draft.additional.documents.find((item) => item.id === id);
  if (document?.url?.startsWith('blob:')) URL.revokeObjectURL(document.url);
  emit("update", {
    section: "additional",
    key: "documents",
    value: props.draft.additional.documents.filter((item) => item.id !== id),
  });
}
function addDocuments(event) {
  const input = event.target;
  const files = [...(input.files || [])].filter((item) =>
    item.type === 'application/pdf' || /\.pdf$/i.test(item.name),
  );
  input.value = '';
  if (!files.length) return;

  const additions = files.map((item, index) => {
    const bytes = item.size;
    const size = bytes < 1024
      ? `${bytes} B`
      : bytes < 1024 * 1024
        ? `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(bytes / 1024)} KB`
        : `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(bytes / (1024 * 1024))} MB`;
    return {
      id: `document_${Date.now()}_${index}`,
      name: item.name,
      size,
      file: item,
      url: URL.createObjectURL(item),
    };
  });

  emit('update', {
    section: 'additional',
    key: 'documents',
    value: [...props.draft.additional.documents, ...additions],
  });
}
function toggleDay(day) {
  const days = props.draft.schedule.matchDays.includes(day)
    ? props.draft.schedule.matchDays.filter((item) => item !== day)
    : [...props.draft.schedule.matchDays, day];
  emit("update", { section: "schedule", key: "matchDays", value: days });
}
</script>
<template>
  <section v-if="step === 1" class="ct-form-section">
    <header>
      <div>
        <h2>{{ t('createLeague.steps.basic.title') }}</h2>
        <p>{{ t('createLeagueUi.basicSubtitle') }}</p>
      </div>
      <small>{{ progressLabel(1) }}</small>
    </header>
    <div class="ct-fields ct-fields--12 ct-fields--basic">
      <label class="ct-field ct-col-6"><span>{{ t('competitionFields.organizer') }}</span><input :value="draft.basic.organizer" readonly></label>
      <label class="ct-field ct-col-6"><span>{{ t('competitionFields.name') }} <i>*</i></span><input :value="draft.basic.name" maxlength="100" :aria-invalid="!!errors.name" @input="update('basic','name',$event)"><small :class="{error:errors.name}" role="alert">{{ errors.name || draft.basic.name.length + '/100' }}</small></label>
      <label class="ct-field ct-field--wide ct-field--textarea"><span>{{ t('competitionFields.description') }} <i>*</i></span><textarea maxlength="500" :value="draft.basic.description" :aria-invalid="!!errors.description" @input="update('basic','description',$event)"></textarea><small v-if="errors.description" class="error" role="alert">{{ errors.description }}</small><small v-else>{{ draft.basic.description.length }}/500</small></label>
      <CompetitionCoverField :cover="draft.basic.cover" :crop="draft.basic.coverCrop" :alt="draft.basic.name" :server-error="errors.cover" @update:cover="update('basic','cover',$event)" @update:crop="update('basic','coverCrop',$event)" @update:file="update('basic','coverFile',$event)" @preview="$emit('cover-preview',$event)" />
      <div class="ct-field ct-col-4"><span>{{ t('competitionFields.country') }} <i>*</i></span><CountrySelect id="cl-country-select" v-model="countryCode" :countries="countries" :disabled="countriesLoading || !countries.length" :placeholder="countriesLoading ? t('editProfile.countriesLoading') : countriesError || !countries.length ? t('editProfile.countriesUnavailable') : t('editProfile.selectNationality')" :search-placeholder="t('editProfile.searchCountries')" :no-results-label="t('editProfile.noCountriesFound')" :count-label="t('editProfile.countryCountLabel')"/><small v-if="errors.country_id" class="error" role="alert">{{ errors.country_id }}</small><small v-if="countriesError || (!countriesLoading && !countries.length)" class="ct-country-load-error" role="alert">{{ countriesError || t('editProfile.countriesUnavailable') }} <button type="button" @click="retryCountries">{{ t('common.actions.retry') }}</button></small></div>
      <label class="ct-field ct-col-4"><span>{{ t('competitionFields.city') }} <i>*</i></span><input :value="draft.basic.city" :aria-invalid="!!errors.city" @input="update('basic','city',$event)"><small v-if="errors.city" class="error" role="alert">{{ errors.city }}</small></label>
      <label v-if="!quickCreate" class="ct-field ct-col-4"><span>{{ t('competitionFields.visibility') }} <i>*</i></span><select :value="draft.basic.visibility" :aria-invalid="!!errors.visibility" @change="update('basic','visibility',$event)"><option value="" disabled>{{ t('formOptions.selectOption') }}</option><option value="Public">{{ t('createLeagueUi.options.public') }}</option><option value="Unlisted">{{ t('createLeagueUi.options.unlisted') }}</option><option value="Private">{{ t('createLeagueUi.options.private') }}</option></select><small v-if="errors.visibility" class="error" role="alert">{{ errors.visibility }}</small></label>
      <CompetitionTagsField v-if="!quickCreate" :model-value="draft.basic.tags || []" @update:model-value="update('basic','tags',$event)" />
    </div>
  </section>
  <section v-else-if="step === 2" class="ct-form-section">
    <header><div><h2>{{ t('createLeague.steps.game.title') }}</h2><p>{{ t('createLeagueGame.subtitle') }}</p></div><small>{{ progressLabel(2) }}</small></header>
    <p v-if="catalogLoading" class="ct-catalog-state" role="status">{{ t('competitionGameCatalog.loading') }}</p>
    <p v-else-if="catalogError" class="ct-catalog-state" role="alert">{{ t('competitionGameCatalog.error') }} <button type="button" @click="emit('retry-catalog')">{{ t('competitionGameCatalog.retry') }}</button></p>
    <p v-else-if="!disciplineCatalog.length" class="ct-catalog-state" role="status">{{ t('competitionGameCatalog.empty') }}</p>
    <div class="ct-fields ct-fields--12 ct-game-fields ct-game-fields--league">
      <label class="ct-field ct-col-4"><span>{{ t('competitionFields.gameType') }} <i>*</i></span><select :value="draft.format.gameType" :disabled="catalogLoading || !gameTypes.length" @change="update('format','gameType',$event)"><option value="" disabled>{{ t('formOptions.selectOption') }}</option><option v-if="draft.format.gameType && !gameTypes.includes(draft.format.gameType)" :value="draft.format.gameType" disabled>{{ draft.format.gameType }} — {{ t('competitionGameCatalog.savedValue') }}</option><option v-for="item in gameTypes" :key="item" :value="item">{{ item === 'Pool' ? t('formOptions.pool') : item === 'Snooker' ? t('formOptions.snooker') : item }}</option></select></label>
      <label class="ct-field ct-col-4"><span>{{ t('competitionFields.discipline') }} <i>*</i></span><select :value="draft.format.discipline" :disabled="catalogLoading || (!disciplines.length && !hasUnlistedDiscipline)" @change="selectDiscipline(disciplines.find((item) => item.name === $event.target.value))"><option value="" disabled>{{ t('formOptions.selectOption') }}</option><option v-if="hasUnlistedDiscipline" :value="draft.format.discipline" disabled>{{ disciplineLabel(draft.format.discipline) }} — {{ t('competitionGameCatalog.savedValue') }}</option><option v-for="item in disciplines" :key="item.id" :value="item.name">{{ disciplineLabel(item.name) }}</option></select></label>
      <label class="ct-field ct-col-4"><span>{{ t('competitionFields.ruleset') }} <i>*</i></span><select :value="draft.format.ruleset" :disabled="!rulesets.length || Boolean(selectedDiscipline?.ruleset)" @change="update('format','ruleset',$event)"><option value="" disabled>{{ t('formOptions.selectOption') }}</option><option v-for="item in rulesets" :key="item" :value="item">{{ RULESET_LABEL_KEYS[item] ? t(`formOptions.${RULESET_LABEL_KEYS[item]}`) : item }}</option></select></label>
      <label class="ct-field ct-col-4"><span>{{ t('competitionFields.winConditionType') }} <i>*</i></span><select :value="pointBased ? 'race_to' : draft.format.winConditionType" :disabled="pointBased" @change="update('format','winConditionType',$event)"><option value="race_to">{{ t('formOptions.raceTo') }}</option><option v-if="!pointBased" value="best_of">{{ t('formOptions.bestOf') }}</option></select></label>
      <label v-if="manualUnitPoints" class="ct-field ct-col-4"><span>{{ t('competitionFields.unitTarget') }} <i>*</i></span><input type="number" min="1" max="1000" step="1" inputmode="numeric" :aria-invalid="!!errors['scoring_options.unit_target']" :value="scoringOptions.unitTarget" @input="setScoringOption('unitTarget',$event.target.value === '' ? '' : Number($event.target.value))"><small v-if="errors['scoring_options.unit_target']" class="error" role="alert">{{ errors['scoring_options.unit_target'] }}</small></label>
      <label v-if="manualUnitPoints && scoringProfile?.rack_variant" class="ct-field ct-col-4"><span>{{ t('competitionFields.rackVariant') }} <i>*</i></span><select :value="scoringOptions.rackVariant" @change="setScoringOption('rackVariant',$event.target.value)"><option value="short_9_ball">{{ t('formOptions.shortRack') }}</option><option value="full_15_ball">{{ t('formOptions.fullRack') }}</option></select></label>
      <label v-if="draft.format.winConditionType === 'best_of'" class="ct-field ct-col-4"><span>{{ t('competitionFields.bestOf') }} <i>*</i></span><input type="number" min="1" step="1" inputmode="numeric" :aria-invalid="!!errors.best_of" :value="draft.format.bestOf" @input="update('format','bestOf',$event)"><small v-if="errors.best_of" class="error" role="alert">{{ errors.best_of }}</small></label>
      <label v-else class="ct-field ct-col-4"><span>{{ pointBased ? t('competitionFields.targetPoints') : t('competitionFields.raceTo') }} <i>*</i></span><input type="number" min="1" max="4294967295" step="1" inputmode="numeric" :aria-invalid="!!errors.race_to" :value="draft.format.raceTo" @input="update('format','raceTo',$event)"><small v-if="errors.race_to" class="error" role="alert">{{ errors.race_to }}</small></label>
      <p v-if="shootOut" class="ct-catalog-state ct-col-12" role="note">{{ t('competitionFields.shootOutTimingNote', { duration: Math.floor((scoringProfile.match_duration_seconds || 600) / 60), firstClock: scoringProfile.shot_clock_seconds || 15, finalClock: scoringProfile.final_shot_clock_seconds || 10 }) }}</p>
      <label class="ct-field ct-col-4"><span>{{ t('competitionFields.format') }}</span><input :value="t('createLeague.roundRobin')" readonly></label>
      <label class="ct-field ct-col-6"><span>{{ t('competitionFields.maxPlayers') }} <i>*</i></span><input type="number" min="2" max="256" :value="draft.format.maxPlayers" @input="update('format','maxPlayers',$event)"><small>{{ t('createLeague.fields.playerHelp') }}</small></label>
      <label class="ct-field ct-col-6"><span>{{ t('competitionFields.rounds') }} <i>*</i></span><input type="number" min="1" :value="roundRobinRoundCount(draft.format.maxPlayers)" readonly><small>{{ t('createLeague.fields.roundsHelp') }}</small></label>
      <label class="ct-field ct-col-12"><span>{{ t('competitionFields.pointsSystem') }} <i>*</i></span><select :value="draft.format.pointsSystem" @change="update('format','pointsSystem',$event)"><option value="Win = 3, Draw = 1, Loss = 0">{{ t('createLeagueUi.options.pointsThree') }}</option><option value="Win = 2, Loss = 0">{{ t('createLeagueUi.options.pointsTwo') }}</option></select></label>
      <div class="ct-field ct-col-6"><span>{{ t('competitionFields.handicap') }} <i>*</i></span><span class="ct-segment" role="group" :aria-label="t('competitionFields.handicap')"><button type="button" :class="{active:draft.format.handicap}" @click="update('format','handicap',true)">{{ t('formOptions.yes') }}</button><button type="button" :class="{active:!draft.format.handicap}" @click="update('format','handicap',false)">{{ t('formOptions.no') }}</button></span></div>
      <label class="ct-field ct-col-6"><span>{{ t('competitionFields.breakFormat') }} <i>*</i></span><select :value="draft.format.breakFormat" @change="update('format','breakFormat',$event)"><option value="" disabled>{{ t('formOptions.selectOption') }}</option><option value="winner_break">{{ t('formOptions.winnerBreak') }}</option><option value="alternate_break">{{ t('formOptions.alternateBreak') }}</option></select></label>
      <label class="ct-field ct-col-4 ct-economy-field"><span>{{ t('competitionFields.entryFee') }} <i>*</i></span><input type="number" min="0" step="0.01" :value="draft.format.entryFee" placeholder="0.00" @input="update('format','entryFee',$event)"></label>
      <label class="ct-field ct-col-4 ct-economy-field"><span>{{ t('competitionFields.prizePool') }} <i>*</i></span><input type="number" min="0" step="0.01" :value="draft.format.prizePool" placeholder="0.00" @input="update('format','prizePool',$event)"></label>
      <div class="ct-field ct-col-4 ct-economy-field"><span id="ct-league-currency-label">{{ t('competitionFields.currency') }} <i>*</i></span><CurrencySelect id="ct-league-currency" labelledby="ct-league-currency-label" :model-value="draft.format.currency || DEFAULT_REGION.currency" :invalid="!!errors.currency" :placeholder="t('formOptions.selectOption')" :search-placeholder="t('formOptions.searchCurrencies')" :no-results-label="t('formOptions.noCurrenciesFound')" :count-label="t('formOptions.currencyCountLabel')" @update:model-value="update('format','currency',$event)"/><small v-if="errors.currency" class="error" role="alert">{{ errors.currency }}</small></div>
      <label class="ct-field ct-field--textarea ct-col-12"><span>{{ t('competitionFields.prizeNotes') }} <i>*</i></span><textarea maxlength="5000" :value="draft.additional.prizeNotes" @input="update('additional','prizeNotes',$event)"></textarea><small>{{ draft.additional.prizeNotes.length }}/5000</small></label>
      <label class="ct-field ct-field--wide"><span>{{ t('competitionFields.division') }} <i>*</i></span><span class="ct-pills"><button v-for="item in [{value:'All Levels',key:'allLevels'},{value:'Beginner',key:'beginner'},{value:'Intermediate',key:'intermediate'},{value:'Advanced',key:'advanced'},{value:'Pro',key:'pro'}]" :key="item.value" type="button" :class="{active:draft.format.division===item.value}" @click="update('format','division',item.value)">{{ t(`formOptions.${item.key}`) }}</button></span><small>{{ t('formOptions.divisionHelp') }}</small></label>
    </div>
  </section>
  <section v-else-if="step === 3" class="ct-form-section">
    <header>
      <div>
        <h2>{{ t('createLeague.steps.schedule.title') }}</h2>
        <p>{{ t(quickCreate ? 'createLeagueUi.quickScheduleSubtitle' : 'createLeagueUi.scheduleSubtitle') }}</p>
      </div>
      <small>{{ progressLabel(3) }}</small>
    </header>
    <h3 class="ct-subheading">{{ t('createTournament.date.registrationSettings') }}</h3>
    <div class="ct-fields ct-fields--12 ct-schedule-fields">
      <label v-if="!quickCreate" class="ct-field ct-col-6"><span>{{ t('competitionFields.registrationType') }} <i>*</i></span><select :value="draft.format.registrationType" @change="update('format','registrationType',$event)"><option value="" disabled>{{ t('formOptions.selectOption') }}</option><option value="open">{{ t('createLeagueUi.options.openRegistration') }}</option><option value="invite_only">{{ t('createLeagueUi.options.inviteOnly') }}</option></select></label>
      <CompetitionApprovalField class="ct-col-6" :model-value="draft.basic.approvalRequired" @update:model-value="update('basic','approvalRequired',$event)" />
      <AcceptedPaymentMethodsField :model-value="draft.format.acceptedPaymentMethods || []" :paid="Number(draft.format.entryFee) > 0" :error="errors.accepted_payment_methods" @update:model-value="update('format','acceptedPaymentMethods',$event)" />
    </div>
    <h3 v-if="!quickCreate" class="ct-subheading">{{ t('createTournament.date.registrationDates') }}</h3>
    <div v-if="!quickCreate" class="ct-fields ct-fields--12 ct-schedule-fields">
      <label class="ct-field ct-col-6"><span>{{ t('competitionFields.registrationStartDate') }} <i>*</i></span><input type="date" :max="draft.schedule.registrationDeadline || undefined" :value="draft.schedule.registrationStartDate" @input="update('schedule', 'registrationStartDate', $event)"></label>
      <label class="ct-field ct-col-6"><span>{{ t('competitionFields.registrationDeadline') }} <i>*</i></span><input type="date" :min="draft.schedule.registrationStartDate || undefined" :max="draft.schedule.startDate || undefined" :value="draft.schedule.registrationDeadline" @input="update('schedule', 'registrationDeadline', $event)"></label>
    </div>
    <div v-if="!quickCreate" class="ct-fields ct-fields--12 ct-player-requirements">
      <label class="ct-field ct-field--textarea ct-col-12"><span>{{ t('competitionFields.playerRequirements') }}</span><textarea maxlength="500" :value="draft.additional.playerRequirements" @input="update('additional','playerRequirements',$event)"></textarea><small>{{ draft.additional.playerRequirements.length }}/500</small></label>
    </div>

    <h3 class="ct-subheading">{{ t(quickCreate ? 'createLeague.steps.schedule.title' : 'createTournament.date.tournamentDates') }}</h3>
    <div class="ct-fields ct-fields--12 ct-schedule-fields">
      <label class="ct-field ct-col-12"><span>{{ t('createLeague.fields.seasonName') }} <i>*</i></span><input maxlength="100" :value="draft.schedule.seasonName" @input="update('schedule', 'seasonName', $event)"></label>
      <label v-if="!quickCreate" class="ct-field ct-col-4"><span>{{ t('competitionFields.startDate') }} <i>*</i></span><input type="date" :value="draft.schedule.startDate" @input="update('schedule', 'startDate', $event)"></label>
      <label v-if="!quickCreate" class="ct-field ct-col-4"><span>{{ t('competitionFields.endDate') }} <i>*</i></span><input type="date" :value="draft.schedule.endDate" @input="update('schedule', 'endDate', $event)"></label>
      <label v-if="!quickCreate" class="ct-field ct-col-4"><span>{{ t('competitionFields.timeZone') }} <i>*</i></span><select :value="draft.schedule.timezone" @change="update('schedule', 'timezone', $event)"><option value="" disabled>{{ t('formOptions.selectOption') }}</option><optgroup v-for="group in timeZoneGroups" :key="group.label" :label="group.label"><option v-for="timeZone in group.options" :key="timeZone.value" :value="timeZone.value">{{ timeZone.label }}</option></optgroup></select></label>
      <label class="ct-field ct-field--wide"><span>{{ t('createLeague.fields.matchDays') }} <i>*</i></span><span class="ct-pills"><button v-for="day in ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']" :key="day" type="button" :class="{ active: draft.schedule.matchDays.includes(day) }" @click="toggleDay(day)">{{ t(`createLeagueUi.days.${day}`) }}</button></span></label>
    </div>

    <template v-if="!quickCreate">
    <h3 class="ct-subheading">{{ t('createTournament.date.dailySchedule') }}</h3>
    <div class="ct-fields ct-fields--12 ct-schedule-fields">
      <label class="ct-field ct-col-6"><span>{{ t('competitionFields.estimatedMatchValue', 'Estimated Match Duration') }}</span><input type="number" min="1" :max="draft.schedule.estimatedMatchType === 'minute' ? 260 : 12" step="1" inputmode="numeric" :value="draft.schedule.estimatedMatchValue" @input="update('schedule','estimatedMatchValue',$event)"><small>{{ t('competitionFields.estimatedMatchHelp') }}</small></label>
      <label class="ct-field ct-col-6"><span>{{ t('competitionFields.estimatedMatchType', 'Duration Unit') }}</span><select :value="draft.schedule.estimatedMatchType" @change="update('schedule','estimatedMatchType',$event)"><option value="">{{ t('formOptions.selectOption') }}</option><option value="hour" :disabled="Number(draft.schedule.estimatedMatchValue) > 12">{{ t('competitionFields.hour', 'Hour') }}</option><option value="minute">{{ t('competitionFields.minute', 'Minute') }}</option></select></label>
      <label class="ct-field ct-col-6"><span>{{ t('competitionFields.checkInTime') }} <i>*</i></span><input type="time" :value="draft.schedule.checkInTime" @input="update('schedule','checkInTime',$event)"></label>
      <label class="ct-field ct-col-6"><span>{{ t('competitionFields.firstMatchTime') }} <i>*</i></span><input type="time" :value="draft.schedule.firstMatchTime" @input="update('schedule', 'firstMatchTime', $event)"></label>
      <label class="ct-field ct-col-6"><span>{{ t('competitionFields.lastMatchTime') }} <i>*</i></span><input type="time" :value="draft.schedule.lastMatchTime" @input="update('schedule','lastMatchTime',$event)"></label>
      <label class="ct-field ct-col-6"><span>{{ t('competitionFields.checkoutTime') }} <i>*</i></span><input type="time" :value="draft.schedule.checkoutTime" @input="update('schedule','checkoutTime',$event)"></label>
    </div>
    </template>

    <h3 class="ct-subheading">{{ t('createLeague.steps.schedule.title') }}</h3>
    <div class="ct-fields ct-fields--12 ct-schedule-fields">
      <label class="ct-field ct-col-6"><span>{{ t('createLeague.fields.matchFrequency') }} <i>*</i></span><select :value="draft.schedule.matchFrequency" @change="update('schedule', 'matchFrequency', $event)"><option value="" disabled>{{ t('formOptions.selectOption') }}</option><option value="Weekly">{{ t('createLeagueUi.options.weekly') }}</option><option value="Monthly">{{ t('createLeagueUi.options.monthly') }}</option><option value="Daily">{{ t('createLeagueUi.options.daily') }}</option></select></label>
      <label class="ct-field ct-col-6"><span>{{ t('createLeague.fields.breakWeeks') }} <i>*</i></span><input type="number" min="0" max="12" :value="draft.schedule.breakWeeks" @input="update('schedule', 'breakWeeks', $event)"></label>
    </div>
    <aside class="ct-schedule-summary">
      <svg class="ct-icon"><use href="#i-calendar" /></svg>
      <div>
        <b>{{ t(quickCreate ? 'common.labels.season' : 'createLeagueUi.seasonDuration') }}</b
        ><small
          >{{ quickCreate ? (draft.schedule.seasonName || '—') : [draft.schedule.startDate, draft.schedule.endDate].filter(Boolean).join(' – ') || '—' }}</small
        >
      </div>
      <span v-if="scheduleSummaryMatchNights"
        ><b>{{ t('createLeagueUi.matchNights') }}</b
        ><small
          >{{ scheduleSummaryMatchNights }}</small
        ></span
      ><em v-if="scheduleSummaryRounds || String(draft.schedule.breakWeeks ?? '') !== ''"
        ><b
          v-if="scheduleSummaryRounds"
          >{{ scheduleSummaryRounds }} {{ scheduleSummaryRounds===1?t('createLeague.round',{count:''}):t('createLeague.rounds',{count:''}) }}</b
        ><small v-if="String(draft.schedule.breakWeeks ?? '') !== ''">{{ t('createLeagueUi.breakWeeks',{count:draft.schedule.breakWeeks}) }}</small></em
      >
    </aside>
  </section>
  <section v-else-if="step === 4" class="ct-form-section cl-venues-step">
    <header>
      <div>
        <h2>{{ t('createLeague.steps.venues.title') }}</h2>
        <p>{{ t('createLeagueUi.venuesSubtitle') }}</p>
      </div>
      <small>{{ progressLabel(4) }}</small>
    </header>
    <div class="cl-venue-step-tools">
      <p class="cl-venue-selection-count">{{ t('createLeagueUi.selectedVenues', { count: draft.venues.length }) }}</p>
      <RouterLink class="cl-add" :to="{ name: 'organizer-venues' }"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>{{ t('createLeagueUi.addVenue') }}</RouterLink>
    </div>
    <p v-if="venuesLoading" class="cl-venue-state" role="status">{{ t('createMessages.loading') }}</p>
    <p v-else-if="venuesError" class="cl-venue-state" role="alert">{{ venuesError }} <button type="button" @click="$emit('retry-venues')">{{ t('common.actions.retry') }}</button></p>
    <p v-else-if="!venueOptions.length" class="cl-venue-state">{{ t('createTournament.date.noVenues') }}</p>
    <div class="cl-venues">
      <div
        v-for="item in venueOptions"
        :key="item.id"
        class="cl-venue-option"
        :class="{ active: selectedVenueId === item.id, selected: draft.venues.some((selected) => selected.id === item.id) }"
      >
        <label class="cl-venue-option__select">
          <input type="checkbox" :checked="draft.venues.some((selected) => selected.id === item.id)" @change="toggleVenue(item)" />
          <img v-if="item.image && !failedVenueImages.has(item.id)" :src="item.image" :alt="item.name" @error="markVenueImageFailed(item.id)" />
          <div v-else class="ct-venue-option__image ct-venue-option__image--empty" aria-hidden="true"><svg class="org-icon"><use href="#org-building" /></svg></div>
          <span>
            <b>{{ item.name }}</b>
            <small>{{ item.address }}</small>
            <small>{{ item.city }} · {{ t('createLeagueUi.tables',{count:item.tables}) }}</small>
          </span>
        </label>
      </div>
    </div>
    <div v-if="venue.id" class="ct-venue-grid">
      <article class="cl-venue-detail">
        <header><b>{{ t('createLeagueUi.venueDetails') }}</b></header>
        <img v-if="venue.image && !failedVenueImages.has(venue.id)" class="ct-selected-venue__image" :src="venue.image" :alt="venue.name" @error="markVenueImageFailed(venue.id)" />
        <div v-else class="ct-selected-venue__image ct-selected-venue__image--empty" aria-hidden="true"><svg class="org-icon"><use href="#org-building" /></svg></div>
        <div>
          <h3>{{ venue.name }}</h3>
          <p>{{ venue.address }}</p>
          <p>{{ venue.city }} · {{ t('createLeagueUi.tables',{count:venue.tables}) }}</p>
          <small>{{ venue.description }}</small>
        </div>
      </article>
      <aside class="ct-map">
        <span>{{ t('createLeagueUi.location') }}</span>
        <div>
          <svg class="ct-icon"><use href="#i-pin" /></svg><b>{{ venue.city }}</b
          ><small>{{ venue.address }}</small>
        </div>
        <button type="button">{{ t('createLeague.viewOnMap') }}</button>
      </aside>
    </div>
    <div v-else class="cl-venue-empty"><span aria-hidden="true"><svg class="org-icon"><use href="#org-building" /></svg></span><p>{{ t('createLeagueUi.selectVenuePrompt') }}</p></div>
  </section>
  <section v-else-if="step === 5" class="ct-form-section">
    <header>
      <div>
        <h2>{{ t('createLeague.steps.additional.title') }}</h2>
        <p>{{ t('createLeagueUi.additionalSubtitle') }}</p>
      </div>
      <small>{{ progressLabel(5) }}</small>
    </header>
    <div class="ct-fields ct-fields--12">
      <CompetitionRulesField v-if="!isQuickLeagueFieldExcluded('additional', 'rules', creationMode)" :model-value="draft.additional.rules" @update:model-value="update('additional','rules',$event)" />
      <label v-if="!quickCreate" class="ct-field ct-col-6"
        ><span>{{ t('competitionFields.dressType') }} <i>*</i></span
        ><input
          type="text"
          :value="draft.additional.dressType"
          @input="update('additional', 'dressType', $event)" /></label
      ><label v-if="!quickCreate" class="ct-field ct-col-6"
        ><span>{{ t('competitionFields.contactEmail') }} <i>*</i></span
        ><input
          type="email"
          :value="draft.additional.contactEmail"
          @input="update('additional', 'contactEmail', $event)" /></label
      ><label v-if="!quickCreate" class="ct-field ct-col-6"
        ><span>{{ t('competitionFields.whatsapp') }}</span
        ><input
          type="tel"
          inputmode="tel"
          autocomplete="tel"
          :value="draft.additional.whatsapp"
          @input="update('additional', 'whatsapp', $event)" /></label
      ><label v-if="!isQuickLeagueFieldExcluded('additional', 'welcomeMessage', creationMode)" class="ct-field ct-field--wide ct-field--textarea"
        ><span>{{ t('competitionFields.welcomeMessage') }} <i>*</i></span
        ><textarea
          maxlength="1000"
          :value="draft.additional.welcomeMessage"
          @input="update('additional', 'welcomeMessage', $event)"
        ></textarea
        ><small>{{ draft.additional.welcomeMessage.length }}/1000</small></label>
      <label v-if="!quickCreate" class="ct-field ct-field--wide ct-field--textarea ct-additional-field--rules"><span>{{ t('competitionFields.refundPolicy') }} <i>*</i></span><textarea maxlength="5000" :value="draft.additional.refundPolicy" @input="update('additional','refundPolicy',$event)"></textarea><small>{{ draft.additional.refundPolicy.length }}/5000</small></label>
      <label v-if="!quickCreate" class="ct-field ct-col-6"><span>{{ t('competitionFields.supportContact') }} <i>*</i></span><input :value="draft.additional.supportContact" @input="update('additional','supportContact',$event)"></label>
      <label v-if="!quickCreate" class="ct-field ct-col-6"><span>{{ t('competitionFields.streamUrl') }}</span><input type="url" :value="draft.additional.streamUrl" @input="update('additional','streamUrl',$event)"></label>
      <div v-if="!quickCreate" class="cl-documents ct-field--wide">
        <span>{{ t('competitionFields.documents') }} <small>({{ t('createLeague.optional') }})</small></span
        ><label
          ><input class="cl-file" type="file" accept="application/pdf" multiple @change="addDocuments" /><svg
            class="ct-icon"
          >
            <use href="#i-arrow" /></svg
          >{{ t('createLeague.uploadPdfs') }}</label
        >
        <ul>
          <li v-for="document in draft.additional.documents" :key="document.id">
            <span
              ><b>{{ document.name }}</b
              ><small>{{ document.size }}</small></span
            ><button type="button" @click="removeDocument(document.id)">
              ×
            </button>
          </li>
        </ul>
      </div>
      <div class="ct-field ct-field--wide"><span>{{ t('competitionFields.socialLinks') }} <small>({{ t('createLeague.optional') }})</small></span><CompetitionSocialLinks :model-value="draft.additional.socialLinks" @update:model-value="$emit('update',{section:'additional',key:'socialLinks',value:$event})" /></div>
    </div>
  </section>
  <section v-else class="ct-form-section ct-review">
    <header>
      <div>
        <h2>{{ t('createLeague.steps.review.title') }}</h2>
        <p>{{ t('createLeagueUi.reviewSubtitle') }}</p>
      </div>
      <small>{{ progressLabel(stepCount) }}</small>
    </header>
    <article class="ct-review-card">
      <header>
        <div>
          <svg class="ct-icon"><use href="#h-news" /></svg
          ><span><h3>{{ t('createLeague.steps.basic.title') }}</h3></span>
        </div>
        <button type="button" @click="$emit('edit', 1)">✎ {{ t('createLeague.edit') }}</button>
      </header>
      <dl>
        <div>
          <dt>{{ t('createLeagueUi.review.name') }}</dt>
          <dd>{{ draft.basic.name }}</dd>
        </div>
        <div>
          <dt>{{ t('createLeagueUi.review.organizer') }}</dt>
          <dd>{{ draft.basic.organizer }}</dd>
        </div>
        <div class="ct-review-description">
          <dt>{{ t('createLeagueUi.review.description') }}</dt>
          <dd class="ct-review-description__text" :title="draft.basic.description">{{ draft.basic.description }}</dd>
        </div>
        <div>
          <dt>{{ t('createLeague.fields.country') }}</dt>
          <dd>{{ draft.basic.country }}</dd>
        </div>
        <div>
          <dt>{{ t('createTournament.date.city') }}</dt>
          <dd>{{ draft.basic.city }}</dd>
        </div>
        <div v-if="!quickCreate"><dt>{{ t('competitionFields.visibility') }}</dt><dd>{{ draft.basic.visibility }}</dd></div>
        <div v-if="!quickCreate"><dt>{{ t('competitionFields.tags') }}</dt><dd>{{ (draft.basic.tags || []).join(', ') }}</dd></div>
      </dl>
    </article>
    <article class="ct-review-card">
      <header>
        <div>
          <svg class="ct-icon"><use href="#h-ball" /></svg
          ><span><h3>{{ t('createLeague.steps.game.title') }}</h3></span>
        </div>
        <button type="button" @click="$emit('edit', 2)">✎ {{ t('createLeague.edit') }}</button>
      </header>
      <dl>
        <div>
          <dt>{{ t('createLeague.fields.gameType') }}</dt>
          <dd>{{ draft.format.gameType === 'Pool' ? t('formOptions.pool') : draft.format.gameType === 'Snooker' ? t('formOptions.snooker') : draft.format.gameType }}</dd>
        </div>
        <div><dt>{{ t('createTournament.game.discipline') }}</dt><dd>{{ disciplineLabel(draft.format.discipline) || '—' }}</dd></div>
        <div><dt>{{ t(draft.format.winConditionType === 'best_of' ? 'competitionFields.bestOf' : pointBased ? 'competitionFields.targetPoints' : 'competitionFields.raceTo') }}</dt><dd>{{ draft.format.winConditionType === 'best_of' ? (draft.format.bestOf || '—') : (draft.format.raceTo || '—') }}</dd></div>
        <div v-if="manualUnitPoints"><dt>{{ t('competitionFields.unitTarget') }}</dt><dd>{{ scoringOptions.unitTarget ?? scoringProfile.unit_target ?? '—' }}</dd></div>
        <div v-if="scoringProfile?.rack_variant"><dt>{{ t('competitionFields.rackVariant') }}</dt><dd>{{ t(scoringOptions.rackVariant === 'full_15_ball' ? 'formOptions.fullRack' : 'formOptions.shortRack') }}</dd></div>
        <div>
          <dt>{{ t('createLeagueUi.review.format') }}</dt>
          <dd>{{ t('createLeague.roundRobin') }}</dd>
        </div>
        <div>
          <dt>{{ t('createLeague.fields.numberPlayers') }}</dt>
          <dd>{{ draft.format.maxPlayers }}</dd>
        </div>
        <div>
          <dt>{{ t('createLeague.fields.numberRounds') }}</dt>
          <dd>{{ Number(draft.format.rounds)===1?t('createLeague.round',{count:draft.format.rounds}):t('createLeague.rounds',{count:draft.format.rounds}) }}</dd>
        </div>
        <div><dt>{{ t('createLeague.fields.pointsSystem') }}</dt><dd>{{ draft.format.pointsSystem }}</dd></div>
        <div><dt>{{ t('createTournament.game.handicapAvailable') }}</dt><dd>{{ t(draft.format.handicap ? 'formOptions.yes' : 'formOptions.no') }}</dd></div>
        <div><dt>{{ t('createTournament.game.division') }}</dt><dd>{{ draft.format.division }}</dd></div>
        <div><dt>{{ t('createTournament.game.breakFormat') }}</dt><dd>{{ breakFormatLabelKey(draft.format.breakFormat) ? t(`formOptions.${breakFormatLabelKey(draft.format.breakFormat)}`) : '—' }}</dd></div>
        <div>
          <dt>{{ t('createLeague.fields.entryFee') }}</dt>
          <dd>{{ formatCurrency(draft.format.entryFee) }}</dd>
        </div>
        <div><dt>{{ t('paymentUi.acceptedMethods') }}</dt><dd>{{ (draft.format.acceptedPaymentMethods || []).map((method) => t(`paymentUi.methods.${method}`)).join(', ') || t('paymentUi.none') }}</dd></div>
        <div>
          <dt>{{ t('createLeague.fields.prizePool') }}</dt>
          <dd>{{ formatCurrency(draft.format.prizePool) }}</dd>
        </div>
        <div><dt>{{ t('competitionFields.ruleset') }}</dt><dd>{{ draft.format.ruleset }}</dd></div>
        <div><dt>{{ t('competitionFields.prizeNotes') }}</dt><dd :title="draft.additional.prizeNotes">{{ previewText(draft.additional.prizeNotes) }}</dd></div>
      </dl>
    </article>
    <article class="ct-review-card">
      <header>
        <div>
          <svg class="ct-icon"><use href="#i-calendar" /></svg
          ><span><h3>{{ t('createLeague.steps.schedule.title') }}</h3></span>
        </div>
        <button type="button" @click="$emit('edit', 3)">✎ {{ t('createLeague.edit') }}</button>
      </header>
      <dl>
        <div v-if="quickCreate">
          <dt>{{ t('createLeague.fields.seasonName') }}</dt>
          <dd>{{ draft.schedule.seasonName }}</dd>
        </div>
        <div v-else>
          <dt>{{ t('createLeagueUi.seasonDuration') }}</dt>
          <dd>{{ [draft.schedule.startDate, draft.schedule.endDate].filter(Boolean).join(' – ') || '—' }}</dd>
        </div>
        <div>
          <dt>{{ t('createLeagueUi.review.schedule') }}</dt>
          <dd>
            {{ frequencyLabel(draft.schedule.matchFrequency) || '—' }} ·
            {{ (draft.schedule.matchDays || []).join(", ") || '—' }}
            <template v-if="!quickCreate">{{ draft.schedule.firstMatchTime || '—' }}</template>
          </dd>
        </div>
        <div v-if="!quickCreate">
          <dt>{{ t('createLeagueUi.review.deadline') }}</dt>
          <dd>{{ draft.schedule.registrationDeadline || '—' }}</dd>
        </div>
        <div v-if="!quickCreate"><dt>{{ t('competitionFields.registrationType') }}</dt><dd>{{ t(draft.format.registrationType === 'invite_only' ? 'createLeagueUi.options.inviteOnly' : 'createLeagueUi.options.openRegistration') }}</dd></div>
        <div><dt>{{ t('competitionFields.approvalRequired') }}</dt><dd>{{ draft.basic.approvalRequired ? t('formOptions.yes') : t('formOptions.no') }}</dd></div>
        <div v-if="quickCreate"><dt>{{ t('createLeague.fields.breakWeeks') }}</dt><dd>{{ draft.schedule.breakWeeks }}</dd></div>
        <div v-if="!quickCreate"><dt>{{ t('competitionFields.playerRequirements') }}</dt><dd :title="draft.additional.playerRequirements">{{ previewText(draft.additional.playerRequirements) }}</dd></div>
        <div v-if="!quickCreate"><dt>{{ t('createLeague.fields.registrationOpens') }}</dt><dd>{{ draft.schedule.registrationStartDate || '—' }}</dd></div>
        <div v-if="!quickCreate"><dt>{{ t('competitionFields.estimatedMatchValue', 'Estimated Match Duration') }}</dt><dd>{{ draft.schedule.estimatedMatchValue || '—' }}<template v-if="draft.schedule.estimatedMatchValue && draft.schedule.estimatedMatchType"> {{ t(draft.schedule.estimatedMatchType === 'minute' ? 'competitionFields.minute' : 'competitionFields.hour', draft.schedule.estimatedMatchType === 'minute' ? 'Minute' : 'Hour') }}</template></dd></div>
        <div v-if="!quickCreate"><dt>{{ t('createTournament.date.checkIn') }}</dt><dd>{{ draft.schedule.checkInTime || '—' }}</dd></div>
        <div v-if="!quickCreate"><dt>{{ t('createTournament.date.lastMatchTime') }}</dt><dd>{{ draft.schedule.lastMatchTime || '—' }}</dd></div>
        <div v-if="!quickCreate"><dt>{{ t('createTournament.date.checkoutTime') }}</dt><dd>{{ draft.schedule.checkoutTime || '—' }}</dd></div>
        <div v-if="!quickCreate"><dt>{{ t('competitionFields.timeZone') }}</dt><dd>{{ draft.schedule.timezone || '—' }}</dd></div>

      </dl>
    </article>
    <article class="ct-review-card">
      <header>
        <div>
          <svg class="ct-icon"><use href="#i-pin" /></svg
          ><span><h3>{{ t('createLeague.steps.venues.title') }}</h3></span>
        </div>
        <button type="button" @click="$emit('edit', 4)">✎ {{ t('createLeague.edit') }}</button>
      </header>
      <dl>
        <div>
          <dt>{{ t('createLeagueUi.review.primaryVenue') }}</dt>
          <dd>
            {{
              draft.venues.find((item) => item.primary)?.name || t('createLeagueUi.notSelected')
            }}
          </dd>
        </div>
        <div>
          <dt>{{ t('createLeagueUi.review.address') }}</dt>
          <dd>
            {{ draft.venues.find((item) => item.primary)?.address || "" }}
          </dd>
        </div>
        <div>
          <dt>{{ t('createLeagueUi.review.additionalVenues') }}</dt>
          <dd>{{ Math.max(0, draft.venues.length - 1) }}</dd>
        </div>
      </dl>
    </article>
    <article v-if="!quickCreate || hasQuickLeagueAdditionalReviewDetails(draft.additional)" class="ct-review-card">
      <header>
        <div>
          <svg class="ct-icon"><use href="#i-check" /></svg
          ><span><h3>{{ t('createLeague.steps.additional.title') }}</h3></span>
        </div>
        <button type="button" @click="$emit('edit', 5)">✎ {{ t('createLeague.edit') }}</button>
      </header>
      <dl>
        <div v-if="!quickCreate">
          <dt>{{ t('createLeague.fields.contactEmail') }}</dt>
          <dd>{{ draft.additional.contactEmail }}</dd>
        </div>
        <div v-if="!quickCreate">
          <dt>{{ t('competitionFields.whatsapp') }}</dt>
          <dd>{{ draft.additional.whatsapp || '—' }}</dd>
        </div>
        <div v-if="!quickCreate">
          <dt>{{ t('createLeague.fields.documents') }}</dt>
          <dd>{{ draft.additional.documents.length }}</dd>
        </div>
        <div v-if="!quickCreate">
          <dt>{{ t('createLeague.fields.dressType') }}</dt>
          <dd>{{ draft.additional.dressType }}</dd>
        </div>
        <div v-if="!quickCreate"><dt>{{ t('createTournament.additional.refund') }}</dt><dd :title="draft.additional.refundPolicy">{{ previewText(draft.additional.refundPolicy) }}</dd></div>
        <div v-if="!isQuickLeagueFieldExcluded('additional', 'rules', creationMode)"><dt>{{ t('competitionFields.rules') }}</dt><dd :title="draft.additional.rules">{{ previewText(draft.additional.rules) }}</dd></div>
        <div v-if="!isQuickLeagueFieldExcluded('additional', 'welcomeMessage', creationMode)"><dt>{{ t('createTournament.additional.welcome') }}</dt><dd :title="draft.additional.welcomeMessage">{{ previewText(draft.additional.welcomeMessage) }}</dd></div>
        <div v-if="!quickCreate"><dt>{{ t('createTournament.additional.supportContact') }}</dt><dd>{{ draft.additional.supportContact }}</dd></div>
        <div v-if="!quickCreate"><dt>{{ t('createTournament.additional.stream') }}</dt><dd>{{ draft.additional.streamUrl }}</dd></div>
        <div v-if="!quickCreate || Object.values(draft.additional.socialLinks || {}).some(Boolean)"><dt>{{ t('createTournament.additional.socialLinks') }}</dt><dd>{{ Object.values(draft.additional.socialLinks || {}).filter(Boolean).join(' · ') }}</dd></div>
      </dl>
    </article>
    <label class="ct-confirm"
      ><input
        type="checkbox"
        :checked="draft.confirmed"
        @change="$emit('confirm', $event.target.checked)"
      /><span>✓</span>
      <p>
        {{ t('createLeagueUi.confirmText') }}<small
          >{{ t('createLeagueUi.confirmHelp') }}</small
        >
      </p></label
    >
  </section>
</template>

<style scoped>
.ct-country-load-error { display: flex; align-items: center; gap: 6px; color: var(--danger); }
.ct-country-load-error button { border: 0; padding: 0; color: var(--accent-text); background: transparent; font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; }
.cl-venue-state { margin: 12px 0; color: var(--text-secondary); }
.cl-venue-state button { border: 0; padding: 0; color: var(--accent-text); background: transparent; font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; }
</style>
