<script setup>
import { computed, watch } from 'vue';
import { DISCIPLINE_LABEL_KEYS, RULESET_LABEL_KEYS, RULESETS_BY_GAME_TYPE, roundRobinRoundCount, TOURNAMENT_FORMATS } from '../../../constants/competitionForm';
import { DEFAULT_REGION } from '../../../constants/defaultRegion.js';
import { disciplinesForGameType, gameTypesFromCatalog } from '../../../utils/competitionDisciplines';
import { defaultScoringOptions, findCatalogDiscipline, getDisciplineRulesets } from '../../../utils/competitionScoringProfiles.js';
import CurrencySelect from '../../common/CurrencySelect.vue';
import AcceptedPaymentMethodsField from '../../create-common/AcceptedPaymentMethodsField.vue';
import CompetitionApprovalField from '../../create-common/CompetitionApprovalField.vue';

const ELIMINATION_PLAYER_OPTIONS = Object.freeze([1024, 512, 256, 128, 64, 32, 16, 8, 4]);
const props = defineProps({
  draft: { type: Object, required: true },
  errors: { type: Object, default: () => ({}) },
  disciplineCatalog: { type: Array, default: () => [] },
  catalogLoading: { type: Boolean, default: false },
  catalogError: { type: Boolean, default: false },
  creationMode: { type: String, default: 'normal' },
  totalSteps: { type: Number, default: 6 },
});
const emit = defineEmits(['update', 'retry-catalog']);
const gameTypes = computed(() => gameTypesFromCatalog(props.disciplineCatalog));
const disciplines = computed(() => disciplinesForGameType(props.disciplineCatalog, props.draft.gameFormat.gameType));
const hasUnlistedDiscipline = computed(() => Boolean(props.draft.gameFormat.discipline)
  && !disciplines.value.some((item) => item.name === props.draft.gameFormat.discipline));
const selectedDiscipline = computed(() => findCatalogDiscipline(props.disciplineCatalog, props.draft.gameFormat.gameType, props.draft.gameFormat.discipline));
const scoringProfile = computed(() => selectedDiscipline.value?.scoringProfile || props.draft.gameFormat.scoringProfile || null);
const rulesets = computed(() => getDisciplineRulesets(props.disciplineCatalog, props.draft.gameFormat.gameType, props.draft.gameFormat.discipline));
const pointBased = computed(() => scoringProfile.value?.mode === 'point_based');
const manualUnitPoints = computed(() => scoringProfile.value?.result_entry === 'manual_unit_points');
const shootOut = computed(() => scoringProfile.value?.mode === 'timed_frame');
const eliminationFormat = computed(() => ['single_elimination', 'double_elimination'].includes(props.draft.gameFormat.format));
const selectedPlayerLimit = computed(() => {
  const value = props.draft.gameFormat.maxPlayers;
  if (value === '' || value == null) return '';
  const numericValue = Number(value);
  return Number.isInteger(numericValue) ? String(numericValue) : String(value);
});
const currentCustomPlayerLimit = computed(() => {
  const value = Number(selectedPlayerLimit.value);
  return Number.isInteger(value) && value >= 2 && !ELIMINATION_PLAYER_OPTIONS.includes(value)
    ? selectedPlayerLimit.value
    : '';
});
const scoringOptions = computed(() => props.draft.gameFormat.scoringOptions || defaultScoringOptions(scoringProfile.value));
watch(selectedDiscipline, (item) => {
  if (item?.scoringProfile && !props.draft.gameFormat.scoringProfile) emit('update', { section: 'gameFormat', key: 'scoringProfile', value: item.scoringProfile });
}, { immediate: true });
const disciplineLabelKey = (value) => DISCIPLINE_LABEL_KEYS[value] || '';
const update = (key, value) => emit('update', { section: 'gameFormat', key, value });

function selectDiscipline(item) {
  if (!item) return;
  update('discipline', item.name);
  update('scoringProfile', item.scoringProfile || null);
  update('scoringOptions', defaultScoringOptions(item.scoringProfile));
  update('ruleset', item.ruleset || RULESETS_BY_GAME_TYPE[item.gameType]?.[0] || '');
  if (item.scoringProfile?.mode === 'point_based') {
    update('winConditionType', 'race_to');
    update('raceTo', item.scoringProfile.default_target || 100);
    update('bestOf', '');
  }
}

function setScoringOption(key, value) {
  const next = { ...scoringOptions.value, [key]: value };
  if (key === 'rackVariant') next.unitTarget = value === 'full_15_ball' ? 8 : 5;
  update('scoringOptions', next);
}

function updateGameType(value) {
  const nextDisciplines = disciplinesForGameType(props.disciplineCatalog, value);
  update('gameType', value);
  selectDiscipline(nextDisciplines[0]);
}
function updateFormat(value) {
  update('format', value);
  if (value === 'round_robin') update('rounds', roundRobinRoundCount(props.draft.gameFormat.maxPlayers));
}
function updatePlayers(value) {
  update('maxPlayers', value);
}
</script>
<template>
  <section class="ct-form-section"><header><div><h2>{{ $t('createTournament.steps.game') }}</h2><p>{{ $t('createTournament.game.subtitle') }}</p></div><small>{{ $t('createTournament.stepOf',{step:2,total:totalSteps}) }}</small></header>
    <p v-if="catalogLoading" class="ct-catalog-state" role="status">{{ $t('competitionGameCatalog.loading') }}</p>
    <p v-else-if="catalogError" class="ct-catalog-state" role="alert">{{ $t('competitionGameCatalog.error') }} <button type="button" @click="emit('retry-catalog')">{{ $t('competitionGameCatalog.retry') }}</button></p>
    <p v-else-if="!disciplineCatalog.length" class="ct-catalog-state" role="status">{{ $t('competitionGameCatalog.empty') }}</p>
    <div class="ct-fields ct-fields--12 ct-game-fields ct-game-fields--tournament">
      <label class="ct-field ct-col-4"><span>{{ $t('competitionFields.gameType') }} <i>*</i></span><select :value="draft.gameFormat.gameType" :disabled="catalogLoading || !gameTypes.length" @change="updateGameType($event.target.value)"><option value="" disabled>{{ $t('formOptions.selectOption') }}</option><option v-if="draft.gameFormat.gameType && !gameTypes.includes(draft.gameFormat.gameType)" :value="draft.gameFormat.gameType" disabled>{{ draft.gameFormat.gameType }} — {{ $t('competitionGameCatalog.savedValue') }}</option><option v-for="item in gameTypes" :key="item" :value="item">{{ item === 'Pool' ? $t('formOptions.pool') : item === 'Snooker' ? $t('formOptions.snooker') : item }}</option></select></label>
      <label class="ct-field ct-col-4"><span>{{ $t('competitionFields.discipline') }} <i>*</i></span><select :value="draft.gameFormat.discipline" :disabled="catalogLoading || (!disciplines.length && !hasUnlistedDiscipline)" @change="selectDiscipline(disciplines.find((item) => item.name === $event.target.value))"><option value="" disabled>{{ $t('formOptions.selectOption') }}</option><option v-if="hasUnlistedDiscipline" :value="draft.gameFormat.discipline" disabled>{{ disciplineLabelKey(draft.gameFormat.discipline) ? $t(`competitionDisciplines.${disciplineLabelKey(draft.gameFormat.discipline)}`) : draft.gameFormat.discipline }} — {{ $t('competitionGameCatalog.savedValue') }}</option><option v-for="item in disciplines" :key="item.id" :value="item.name">{{ disciplineLabelKey(item.name) ? $t(`competitionDisciplines.${disciplineLabelKey(item.name)}`) : item.name }}</option></select></label>
      <label class="ct-field ct-col-4"><span>{{ $t('competitionFields.ruleset') }} <i>*</i></span><select :value="draft.gameFormat.ruleset" :disabled="!rulesets.length || Boolean(selectedDiscipline?.ruleset)" @change="update('ruleset',$event.target.value)"><option value="" disabled>{{ $t('formOptions.selectOption') }}</option><option v-for="item in rulesets" :key="item" :value="item">{{ RULESET_LABEL_KEYS[item] ? $t(`formOptions.${RULESET_LABEL_KEYS[item]}`) : item }}</option></select></label>
      <label class="ct-field ct-col-4"><span>{{ $t('competitionFields.winConditionType') }} <i>*</i></span><select :value="pointBased ? 'race_to' : draft.gameFormat.winConditionType" :disabled="pointBased" @change="update('winConditionType',$event.target.value)"><option value="race_to">{{ $t('formOptions.raceTo') }}</option><option v-if="!pointBased" value="best_of">{{ $t('formOptions.bestOf') }}</option></select></label>
      <label v-if="manualUnitPoints" class="ct-field ct-col-4"><span>{{ $t('competitionFields.unitTarget') }} <i>*</i></span><input type="number" min="1" max="1000" step="1" inputmode="numeric" :aria-invalid="!!errors['scoring_options.unit_target']" :value="scoringOptions.unitTarget" @input="setScoringOption('unitTarget',$event.target.value === '' ? '' : Number($event.target.value))"><small v-if="errors['scoring_options.unit_target']" class="error" role="alert">{{ errors['scoring_options.unit_target'] }}</small></label>
      <label v-if="manualUnitPoints && scoringProfile?.rack_variant" class="ct-field ct-col-4"><span>{{ $t('competitionFields.rackVariant') }} <i>*</i></span><select :value="scoringOptions.rackVariant" @change="setScoringOption('rackVariant',$event.target.value)"><option value="short_9_ball">{{ $t('formOptions.shortRack') }}</option><option value="full_15_ball">{{ $t('formOptions.fullRack') }}</option></select></label>
      <label v-if="draft.gameFormat.winConditionType === 'best_of'" class="ct-field ct-col-4"><span>{{ $t('competitionFields.bestOf') }} <i>*</i></span><input type="number" min="1" step="1" inputmode="numeric" :aria-invalid="!!errors.best_of" :value="draft.gameFormat.bestOf" @input="update('bestOf',$event.target.value)"><small v-if="errors.best_of" class="error" role="alert">{{ errors.best_of }}</small></label>
      <label v-else class="ct-field ct-col-4"><span>{{ pointBased ? $t('competitionFields.targetPoints') : $t('competitionFields.raceTo') }} <i>*</i></span><input type="number" min="1" max="4294967295" step="1" inputmode="numeric" :aria-invalid="!!errors.race_to" :value="draft.gameFormat.raceTo" @input="update('raceTo',$event.target.value)"><small v-if="errors.race_to" class="error" role="alert">{{ errors.race_to }}</small></label>
      <p v-if="shootOut" class="ct-catalog-state ct-col-12" role="note">{{ $t('competitionFields.shootOutTimingNote', { duration: Math.floor((scoringProfile.match_duration_seconds || 600) / 60), firstClock: scoringProfile.shot_clock_seconds || 15, finalClock: scoringProfile.final_shot_clock_seconds || 10 }) }}</p>
      <label class="ct-field ct-col-4"><span>{{ $t('competitionFields.format') }} <i>*</i></span><select :value="draft.gameFormat.format" @change="updateFormat($event.target.value)"><option value="" disabled>{{ $t('formOptions.selectOption') }}</option><option v-for="item in TOURNAMENT_FORMATS" :key="item.value" :value="item.value">{{ $t(`formOptions.${item.label}`) }}</option></select></label>
      <label class="ct-field ct-col-6"><span>{{ $t('competitionFields.maxPlayers') }} <i>*</i></span><select v-if="eliminationFormat" :value="selectedPlayerLimit" :aria-invalid="!!errors.max_players" @change="updatePlayers($event.target.value)"><option value="" disabled>{{ $t('formOptions.selectOption') }}</option><option v-if="currentCustomPlayerLimit" :value="currentCustomPlayerLimit">{{ currentCustomPlayerLimit }}</option><option v-for="count in ELIMINATION_PLAYER_OPTIONS" :key="count" :value="String(count)">{{ count }}</option></select><input v-else type="number" min="2" step="1" :aria-invalid="!!errors.max_players" :value="draft.gameFormat.maxPlayers" @input="updatePlayers($event.target.value)"><small v-if="eliminationFormat">{{ $t('createTournament.game.evenPlayersHelp') }}</small><small v-if="errors.max_players" class="error" role="alert">{{ errors.max_players }}</small></label>
      <label v-if="draft.gameFormat.format === 'round_robin'" class="ct-field ct-col-6"><span>{{ $t('competitionFields.rounds') }} <i>*</i></span><input type="number" min="1" :value="roundRobinRoundCount(draft.gameFormat.maxPlayers)" readonly></label>
      <label class="ct-field ct-col-6"><span>{{ $t('competitionFields.breakFormat') }} <i>*</i></span><select :value="draft.gameFormat.breakFormat" @change="update('breakFormat',$event.target.value)"><option value="" disabled>{{ $t('formOptions.selectOption') }}</option><option value="winner_break">{{ $t('formOptions.winnerBreak') }}</option><option value="alternate_break">{{ $t('formOptions.alternateBreak') }}</option></select></label>
      <label v-if="draft.gameFormat.format === 'round_robin'" class="ct-field ct-col-12"><span>{{ $t('competitionFields.pointsSystem') }} <i>*</i></span><select :value="draft.gameFormat.pointsSystem" @change="update('pointsSystem',$event.target.value)"><option value="" disabled>{{ $t('formOptions.selectOption') }}</option><option value="Win = 3, Draw = 1, Loss = 0">{{ $t('createLeagueUi.options.pointsThree') }}</option><option value="Win = 2, Loss = 0">{{ $t('createLeagueUi.options.pointsTwo') }}</option></select></label>
      <div class="ct-fields ct-fields--12 ct-col-12 ct-economy-fields">
        <label class="ct-field ct-col-4"><span>{{ $t('competitionFields.entryFee') }} <i>*</i></span><input type="number" min="0" :value="draft.gameFormat.entryFee" @input="update('entryFee',$event.target.value)"></label>
        <label class="ct-field ct-col-4"><span>{{ $t('createTournament.game.prize') }} <i>*</i></span><input type="number" min="0" :value="draft.gameFormat.prizePool" @input="update('prizePool',$event.target.value)"></label>
        <div class="ct-field ct-col-4"><span id="ct-tournament-currency-label">{{ $t('competitionFields.currency') }} <i>*</i></span><CurrencySelect id="ct-tournament-currency" labelledby="ct-tournament-currency-label" :model-value="draft.gameFormat.currency || DEFAULT_REGION.currency" :invalid="!!errors.currency" :placeholder="$t('formOptions.selectOption')" :search-placeholder="$t('formOptions.searchCurrencies')" :no-results-label="$t('formOptions.noCurrenciesFound')" :count-label="$t('formOptions.currencyCountLabel')" @update:model-value="update('currency',$event)"/><small v-if="errors.currency" class="error" role="alert">{{ errors.currency }}</small></div>
      </div>
      <label class="ct-field ct-field--textarea ct-col-12"><span>{{ $t('competitionFields.prizeNotes') }} <i>*</i></span><textarea maxlength="10000" :value="draft.additional.prizeNotes" @input="$emit('update',{section:'additional',key:'prizeNotes',value:$event.target.value})"></textarea><small>{{ draft.additional.prizeNotes.length }}/10000</small></label>
      <label :class="['ct-field', creationMode === 'quick' ? 'ct-col-6' : 'ct-col-8']"><span>{{ $t('competitionFields.division') }} <i>*</i></span><span class="ct-pills"><button v-for="item in [{value:'All Levels',key:'allLevels'},{value:'Beginner',key:'beginner'},{value:'Intermediate',key:'intermediate'},{value:'Advanced',key:'advanced'},{value:'Pro',key:'pro'}]" :key="item.value" :class="{active:draft.gameFormat.division===item.value}" type="button" @click="update('division',item.value)">{{ $t(`formOptions.${item.key}`) }}</button></span><small>{{ $t('formOptions.divisionHelp') }}</small></label>
      <div :class="['ct-field', creationMode === 'quick' ? 'ct-col-6' : 'ct-col-4']"><span>{{ $t('competitionFields.handicap') }} <i>*</i></span><span class="ct-segment ct-segment--compact" role="group" :aria-label="$t('competitionFields.handicap')"><button type="button" :class="{active:draft.gameFormat.handicap === true}" :aria-pressed="draft.gameFormat.handicap === true" @click="update('handicap',true)">{{ $t('formOptions.yes') }}</button><button type="button" :class="{active:draft.gameFormat.handicap === false}" :aria-pressed="draft.gameFormat.handicap === false" @click="update('handicap',false)">{{ $t('formOptions.no') }}</button></span></div>
      <div v-if="creationMode === 'quick'" class="ct-col-12">
        <h3 class="ct-subheading">{{ $t('createTournament.date.registrationSettings') }}</h3>
        <div class="ct-fields ct-fields--12">
          <CompetitionApprovalField class="ct-col-6" :model-value="draft.basic.approvalRequired" :locked="Number(draft.gameFormat.entryFee) > 0" @update:model-value="emit('update', { section: 'basic', key: 'approvalRequired', value: $event })" />
          <AcceptedPaymentMethodsField
            :model-value="draft.gameFormat.acceptedPaymentMethods || []"
            :paid="Number(draft.gameFormat.entryFee) > 0"
            :error="errors.accepted_payment_methods"
            @update:model-value="update('acceptedPaymentMethods',$event)"
          />
        </div>
      </div>
    </div>
  </section>
</template>
