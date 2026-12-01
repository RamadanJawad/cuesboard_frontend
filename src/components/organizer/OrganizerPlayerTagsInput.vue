<script setup>
import { computed, nextTick, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import EmptyState from '../common/EmptyState.vue';
import {
  calculateRosterDiff,
  createLocalPlayerTag,
  MAX_PLAYER_NAMES_PER_REQUEST,
  normalizeCompetitionPlayerName,
} from '../../utils/competitionRoster.js';

const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  inputValue: { type: String, default: '' },
  originalPlayers: { type: Array, default: () => [] },
  mode: { type: String, default: 'create', validator: (value) => ['create', 'edit'].includes(value) },
  maxPlayers: { type: [Number, String], default: null },
  editable: { type: Boolean, default: true },
  saving: { type: Boolean, default: false },
  rosterLoading: { type: Boolean, default: false },
  rosterLoaded: { type: Boolean, default: true },
  rosterError: { type: String, default: '' },
  validationMessage: { type: String, default: '' },
  tagErrors: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['update:modelValue', 'update:inputValue', 'retry-roster', 'undo']);

const { t, locale } = useI18n();
const direction = computed(() => String(locale.value).startsWith('ar') ? 'rtl' : 'ltr');
const input = ref(null);
const inputId = `organizer-player-tags-${useId()}`;
const inputError = ref('');
const players = computed(() => Array.isArray(props.modelValue) ? props.modelValue : []);
const newPlayers = computed(() => players.value.filter((player) => player?.kind === 'new' || (player && (player.id ?? player.playerId) == null)));
const existingPlayers = computed(() => players.value.filter((player) => !newPlayers.value.includes(player)));
const max = computed(() => {
  if (props.maxPlayers === null || props.maxPlayers === undefined || String(props.maxPlayers).trim() === '') return null;
  const number = Number(props.maxPlayers);
  return Number.isFinite(number) && number >= 0 ? number : null;
});
const capacityReached = computed(() => max.value !== null && players.value.length >= max.value);
const batchLimitReached = computed(() => newPlayers.value.length >= MAX_PLAYER_NAMES_PER_REQUEST);
const canInteract = computed(() => props.editable && !props.saving && !props.rosterLoading && props.rosterLoaded && !props.rosterError);
const canAdd = computed(() => canInteract.value && !capacityReached.value && !batchLimitReached.value && Boolean(String(props.inputValue || '').trim()));
const rosterDiff = computed(() => calculateRosterDiff(props.originalPlayers, players.value));
const rosterChanged = computed(() => rosterDiff.value.playerNamesToAdd.length > 0 || rosterDiff.value.playerIdsToAdd.length > 0 || rosterDiff.value.playerIdsToRemove.length > 0);
const descriptionId = `${inputId}-description`;
const errorId = `${inputId}-error`;

function setInput(event) {
  emit('update:inputValue', event.target.value);
  inputError.value = '';
}

function addPlayer() {
  if (!canInteract.value) return;
  const result = normalizeCompetitionPlayerName(props.inputValue);
  if (!result.valid) {
    inputError.value = result.reason === 'length'
      ? t('competitionPlayers.playerNameTooLong')
      : result.reason === 'control'
        ? t('competitionPlayers.invalidPlayerName')
        : t('competitionPlayers.playerNameRequired');
    input.value?.focus();
    return;
  }
  if (capacityReached.value) {
    inputError.value = t('competitionPlayers.maximumPlayersReached');
    return;
  }
  if (batchLimitReached.value) {
    inputError.value = t('competitionPlayers.maximumNamesReached');
    return;
  }
  const tag = createLocalPlayerTag(result.name);
  if (!tag) return;
  emit('update:modelValue', [...players.value, tag]);
  emit('update:inputValue', '');
  inputError.value = '';
  input.value?.focus();
}

function handleKeydown(event) {
  if (event.key === 'Enter') {
    event.preventDefault();
    event.stopPropagation();
    if (event.isComposing || event.keyCode === 229) return;
    addPlayer();
    return;
  }
  if (event.key === 'Escape') {
    event.preventDefault();
    emit('update:inputValue', '');
    inputError.value = '';
    return;
  }
  if (event.key === 'Backspace' && !props.inputValue && newPlayers.value.length) {
    event.preventDefault();
    const lastDraft = newPlayers.value.at(-1);
    emit('update:modelValue', players.value.filter((player) => player.clientKey !== lastDraft.clientKey));
    nextTick(() => input.value?.focus());
  }
}

function removePlayer(player) {
  if (!canInteract.value) return;
  emit('update:modelValue', players.value.filter((item) => item.clientKey !== player.clientKey));
  nextTick(() => input.value?.focus());
}
</script>

<template>
  <section class="org-player-tags" :dir="direction" :aria-label="t(mode === 'edit' ? 'competitionPlayers.managePlayers' : 'competitionPlayers.addPlayers')">
    <div class="org-player-tags__heading">
      <div>
        <h2>{{ t(mode === 'edit' ? 'competitionPlayers.managePlayers' : 'competitionPlayers.addPlayers') }}</h2>
        <p v-if="mode === 'edit' && !editable" class="org-player-tags__hint" role="status">{{ t('competitionPlayers.cannotModifyPlayers') }}</p>
        <p v-else class="org-player-tags__hint">{{ t(mode === 'edit' ? 'competitionPlayers.saveHelp' : 'competitionPlayers.createHelp') }}</p>
      </div>
      <span v-if="mode !== 'edit' || (rosterLoaded && !rosterError)" class="org-player-tags__count" aria-live="polite">
        <strong>{{ players.length }}</strong><span><template v-if="max !== null"> / {{ max }} {{ t('competitionPlayers.players') }}</template><template v-else> {{ t(mode === 'edit' ? 'competitionPlayers.players' : 'competitionPlayers.playersAdded') }}</template></span>
      </span>
    </div>

    <div v-if="mode === 'edit' && rosterLoading" class="org-player-tags__state" role="status">
      <span class="org-player-tags__spinner" aria-hidden="true"></span>{{ t('competitionPlayers.loadingPlayers') }}
    </div>
    <div v-else-if="mode === 'edit' && rosterError" class="org-player-tags__state org-player-tags__state--error" role="alert">
      <span>{{ rosterError || t('competitionPlayers.failedToLoadPlayers') }}</span>
      <button type="button" :disabled="saving" @click="emit('retry-roster')">{{ t('competitionPlayers.retry') }}</button>
    </div>

    <template v-else>
      <div class="org-player-tags__entry" :class="{ 'is-disabled': !canInteract || capacityReached || batchLimitReached }">
        <label :for="inputId">{{ t('competitionPlayers.playerName') }}</label>
        <div class="org-player-tags__input-row">
          <input
            :id="inputId"
            ref="input"
            :value="inputValue"
            type="text"
            autocomplete="off"
            :placeholder="t('competitionPlayers.namePlaceholder')"
            :disabled="!canInteract || capacityReached || batchLimitReached"
            :aria-describedby="`${descriptionId}${(inputError || validationMessage) ? ` ${errorId}` : ''}`"
            :aria-invalid="Boolean(inputError || validationMessage)"
            @input="setInput"
            @keydown="handleKeydown"
          >
          <button type="button" :disabled="!canAdd" @click.prevent="addPlayer">{{ t('competitionPlayers.addAction') }}</button>
        </div>
        <p :id="descriptionId" class="org-player-tags__hint">{{ t('competitionPlayers.enterHelp') }}</p>
        <p v-if="capacityReached" class="org-player-tags__notice" role="status">{{ t('competitionPlayers.maximumPlayersReached') }}</p>
        <p v-else-if="batchLimitReached" class="org-player-tags__notice" role="status">{{ t('competitionPlayers.maximumNamesReached') }}</p>
        <p v-if="inputError || validationMessage" :id="errorId" class="org-player-tags__error" role="alert">{{ inputError || validationMessage }}</p>
      </div>

      <div v-if="existingPlayers.length" class="org-player-tags__group">
        <h3>{{ t('competitionPlayers.existingPlayers') }}</h3>
        <div class="org-player-tags__list" role="list">
          <div v-for="player in existingPlayers" :key="player.clientKey || `existing-${player.id ?? player.playerId}`" class="org-player-tags__tag org-player-tags__tag--existing" role="listitem">
            <img v-if="player.image" :src="player.image" alt="" loading="lazy">
            <span class="org-player-tags__tag-name"><bdi dir="auto">{{ player.name }}</bdi></span>
            <span v-if="player.isPlaceholder" class="org-player-tags__kind">{{ t('competitionPlayers.placeholderPlayer') }}</span>
            <button v-if="canInteract" type="button" :aria-label="`${t('competitionPlayers.removePlayer')} ${player.name}`" :title="t('competitionPlayers.removePlayer')" @click="removePlayer(player)">
              <svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5 5 10 10M15 5 5 15"></path></svg>
            </button>
          </div>
        </div>
      </div>

      <div v-if="newPlayers.length" class="org-player-tags__group">
        <h3>{{ t('competitionPlayers.newPlayers') }}</h3>
        <div class="org-player-tags__list" role="list">
          <div v-for="player in newPlayers" :key="player.clientKey" class="org-player-tags__tag org-player-tags__tag--new" role="listitem">
            <span class="org-player-tags__tag-name"><bdi dir="auto">{{ player.name }}</bdi></span>
            <span class="org-player-tags__kind">{{ t('competitionPlayers.newPlayer') }}</span>
            <button v-if="canInteract" type="button" :aria-label="`${t('competitionPlayers.removePlayer')} ${player.name}`" :title="t('competitionPlayers.removePlayer')" @click="removePlayer(player)">
              <svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5 5 10 10M15 5 5 15"></path></svg>
            </button>
          </div>
        </div>
        <p v-for="player in newPlayers.filter((item) => tagErrors[item.clientKey])" :key="`error-${player.clientKey}`" class="org-player-tags__error" role="alert">
          <bdi dir="auto">{{ player.name }}</bdi>: {{ tagErrors[player.clientKey] }}
        </p>
        <p class="org-player-tags__hint">{{ t(mode === 'edit' ? 'competitionPlayers.saveHelp' : 'competitionPlayers.createHelp') }}</p>
      </div>

      <EmptyState v-if="!players.length" :title="t('competitionPlayers.noSelectedPlayers')" density="compact" />

      <div v-if="mode === 'edit' && rosterChanged" class="org-player-tags__diff" aria-live="polite">
        <span v-if="rosterDiff.playerNamesToAdd.length || rosterDiff.playerIdsToAdd.length">{{ t('competitionPlayers.playersToAdd', { count: rosterDiff.playerNamesToAdd.length + rosterDiff.playerIdsToAdd.length }) }}</span>
        <span v-if="rosterDiff.playerIdsToRemove.length">{{ t('competitionPlayers.playersToRemove', { count: rosterDiff.playerIdsToRemove.length }) }}</span>
        <button type="button" :disabled="saving" @click="emit('undo')">{{ t('competitionPlayers.undoChanges') }}</button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.org-player-tags { position: relative; display: grid; gap: 18px; margin: 22px 0; border: 1px solid var(--border-subtle); border-radius: 14px; padding: clamp(18px, 2.8vw, 25px); background: linear-gradient(135deg, color-mix(in srgb, var(--surface-2) 46%, var(--surface-1)), var(--surface-1) 68%); box-shadow: var(--shadow-sm); color: var(--text-primary); }
.org-player-tags::before { position: absolute; inset-block: 17px; inset-inline-start: 0; width: 3px; border-radius: 0 3px 3px 0; background: var(--accent-primary); content: ''; }
.org-player-tags__heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
.org-player-tags__heading h2 { margin: 0; font-size: 17px; font-weight: 850; letter-spacing: -.02em; }
.org-player-tags__hint { margin: 5px 0 0; color: var(--text-secondary); font-size: 12px; line-height: 1.55; }
.org-player-tags__count { flex: 0 0 auto; border: 1px solid var(--border-subtle); border-radius: 9px; padding: 7px 10px; color: var(--text-secondary); background: var(--surface-1); font-size: 12px; font-weight: 750; font-variant-numeric: tabular-nums; }
.org-player-tags__count strong { color: var(--text-primary); }
.org-player-tags__entry label, .org-player-tags__group h3 { display: block; margin: 0 0 8px; color: var(--text-primary); font-size: 12px; font-weight: 800; }
.org-player-tags__input-row { display: flex; gap: 8px; min-width: 0; }
.org-player-tags__input-row input { min-width: 0; flex: 1; height: 44px; border: 1px solid var(--border-subtle); border-radius: 9px; padding: 0 13px; color: var(--text-primary); background: var(--surface-1); font: inherit; font-size: 13px; transition: border-color .16s ease, box-shadow .16s ease; }
.org-player-tags__input-row input::placeholder { color: var(--text-muted); opacity: 1; }
.org-player-tags__input-row input:focus-visible { border-color: var(--accent-primary); outline: none; box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-primary) 18%, transparent); }
.org-player-tags__input-row input:disabled { cursor: not-allowed; opacity: .62; }
.org-player-tags__input-row > button { flex: 0 0 auto; min-width: 72px; border: 1px solid var(--accent-primary); border-radius: 9px; padding: 0 14px; color: var(--accent-text); background: color-mix(in srgb, var(--accent-primary) 9%, var(--surface-1)); font: inherit; font-size: 12px; font-weight: 800; cursor: pointer; transition: background .16s ease, transform .16s ease; }
.org-player-tags__input-row > button:hover:not(:disabled) { background: color-mix(in srgb, var(--accent-primary) 16%, var(--surface-1)); }
.org-player-tags__input-row > button:active:not(:disabled) { transform: translateY(1px); }
.org-player-tags__input-row > button:focus-visible, .org-player-tags__tag button:focus-visible, .org-player-tags__diff button:focus-visible, .org-player-tags__state button:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 3px; }
.org-player-tags__input-row > button:disabled { cursor: not-allowed; opacity: .48; }
.org-player-tags__entry.is-disabled .org-player-tags__hint { color: var(--text-muted); }
.org-player-tags__group { min-width: 0; }
.org-player-tags__list { display: flex; flex-wrap: wrap; gap: 8px; min-width: 0; }
.org-player-tags__tag { display: inline-flex; align-items: center; gap: 8px; max-width: 100%; min-height: 38px; border: 1px solid var(--border-subtle); border-radius: 999px; padding: 4px 6px 4px 10px; background: var(--surface-1); }
.org-player-tags__tag--existing { border-inline-start: 3px solid var(--text-muted); }
.org-player-tags__tag--new { border-inline-start: 3px solid var(--accent-primary); background: color-mix(in srgb, var(--accent-primary) 5%, var(--surface-1)); }
.org-player-tags__tag img { width: 25px; height: 25px; flex: 0 0 25px; border-radius: 50%; object-fit: cover; }
.org-player-tags__tag-name { min-width: 0; overflow-wrap: anywhere; color: var(--text-primary); font-size: 12px; font-weight: 750; }
.org-player-tags__kind { flex: 0 0 auto; border-radius: 999px; padding: 3px 6px; color: var(--text-secondary); background: var(--surface-2); font-size: 10px; font-weight: 750; }
.org-player-tags__tag--new .org-player-tags__kind { color: var(--accent-text); background: color-mix(in srgb, var(--accent-primary) 11%, var(--surface-1)); }
.org-player-tags__tag button { display: grid; width: 26px; height: 26px; flex: 0 0 26px; place-items: center; border: 0; border-radius: 50%; padding: 0; color: var(--text-secondary); background: transparent; cursor: pointer; transition: color .16s ease, background .16s ease; }
.org-player-tags__tag button:hover { color: var(--text-primary); background: var(--surface-2); }
.org-player-tags__tag button svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
.org-player-tags__diff { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding-top: 12px; border-top: 1px solid var(--border-subtle); color: var(--text-secondary); font-size: 12px; font-weight: 700; }
.org-player-tags__diff button, .org-player-tags__state button { border: 0; padding: 4px 0; color: var(--accent-text); background: transparent; font: inherit; font-size: 12px; font-weight: 800; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
.org-player-tags__notice, .org-player-tags__error { margin: 7px 0 0; color: var(--text-secondary); font-size: 12px; line-height: 1.5; }
.org-player-tags__error, .org-player-tags__state--error { color: var(--danger, #a12d2d); }
.org-player-tags__state { display: flex; align-items: center; gap: 10px; min-height: 48px; color: var(--text-secondary); font-size: 13px; }
.org-player-tags__state--error { justify-content: space-between; gap: 14px; }
.org-player-tags__spinner { width: 16px; height: 16px; flex: 0 0 16px; border: 2px solid var(--border-subtle); border-top-color: var(--accent-primary); border-radius: 50%; animation: player-tags-spin .7s linear infinite; }
@keyframes player-tags-spin { to { transform: rotate(360deg); } }
@media (max-width: 540px) {
  .org-player-tags { gap: 15px; border-radius: 12px; padding: 17px 15px; }
  .org-player-tags__heading { gap: 10px; }
  .org-player-tags__heading h2 { font-size: 15px; }
  .org-player-tags__count { padding: 6px 8px; font-size: 11px; }
  .org-player-tags__input-row { flex-direction: column; }
  .org-player-tags__input-row > button { min-height: 40px; }
  .org-player-tags__tag { gap: 6px; padding-inline-start: 8px; }
  .org-player-tags__kind { font-size: 9px; }
}
</style>
