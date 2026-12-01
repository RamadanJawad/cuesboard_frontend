<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import EmptyState from '../common/EmptyState.vue';
import { usePlayerDirectorySearch } from '../../composables/usePlayerDirectorySearch.js';
import { calculateRosterDiff, removeSelectedPlayer, resultingRosterCount, toggleSelectedPlayer } from '../../utils/competitionRoster.js';

const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  originalPlayers: { type: Array, default: () => [] },
  mode: { type: String, default: 'create', validator: (value) => ['create', 'edit'].includes(value) },
  maxPlayers: { type: [Number, String], default: null },
  editable: { type: Boolean, default: true },
  saving: { type: Boolean, default: false },
  rosterLoading: { type: Boolean, default: false },
  rosterLoaded: { type: Boolean, default: true },
  rosterError: { type: String, default: '' },
});
const emit = defineEmits(['update:modelValue', 'retry-roster', 'undo']);

const { t, locale } = useI18n();
const direction = computed(() => String(locale.value).startsWith('ar') ? 'rtl' : 'ltr');
const query = ref('');
const opened = ref(false);
const input = ref(null);
const search = usePlayerDirectorySearch();
const selectedPlayers = computed(() => Array.isArray(props.modelValue) ? props.modelValue : []);
const selectedIds = computed(() => new Set(selectedPlayers.value.map((player) => String(player.id))));
const selectedCount = computed(() => selectedPlayers.value.length);
const max = computed(() => {
  const number = Number(props.maxPlayers);
  return Number.isFinite(number) && number > 0 ? number : null;
});
const rosterCount = computed(() => props.mode === 'edit'
  ? resultingRosterCount(props.originalPlayers, selectedPlayers.value)
  : selectedCount.value);
const capacityReached = computed(() => Boolean(max.value && rosterCount.value >= max.value));
const rosterDiff = computed(() => calculateRosterDiff(props.originalPlayers, selectedPlayers.value));
const playersToAdd = computed(() => rosterDiff.value.playerIdsToAdd.length);
const playersToRemove = computed(() => rosterDiff.value.playerIdsToRemove.length);
const rosterChanged = computed(() => playersToAdd.value > 0 || playersToRemove.value > 0);
const canInteract = computed(() => props.editable && !props.saving && !props.rosterLoading && props.rosterLoaded && !props.rosterError);

watch(query, (value) => {
  if (!opened.value || !canInteract.value) return;
  search.search(value);
});

function openSearch() {
  if (!canInteract.value) return;
  opened.value = true;
  if (search.searchedQuery.value !== query.value.trim() && !search.loading.value) {
    search.search(query.value, { immediate: true });
  }
}

function togglePlayer(player) {
  if (!canInteract.value || player?.id == null) return;
  const selected = selectedIds.value.has(String(player.id));
  if (!selected && capacityReached.value) return;
  const next = toggleSelectedPlayer(selectedPlayers.value, player);
  emit('update:modelValue', next);
}

function removePlayer(player) {
  if (!canInteract.value) return;
  emit('update:modelValue', removeSelectedPlayer(selectedPlayers.value, player.id));
}

function focusSearch() {
  openSearch();
  input.value?.focus();
}

function handleAvatarError(event) {
  event.currentTarget.src = '/images/player-placeholder.svg';
}
</script>

<template>
  <section class="org-player-select" :dir="direction" :aria-label="t(mode === 'edit' ? 'competitionPlayers.managePlayers' : 'competitionPlayers.addPlayers')">
    <div class="org-player-select__heading">
      <div class="org-player-select__heading-copy">
        <h2>
          <span class="org-player-select__title-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"></circle><path d="M3.5 20c0-3.4 2.3-5.4 5.5-5.4s5.5 2 5.5 5.4"></path><path d="M16.2 5.4a3 3 0 0 1 0 5.7m3 8.9c-.2-2.5-1.5-4.2-3.7-4.8"></path></svg>
          </span>
          <span>{{ t(mode === 'edit' ? 'competitionPlayers.managePlayers' : 'competitionPlayers.addPlayers') }}</span>
        </h2>
        <p v-if="mode === 'edit' && !editable" class="org-player-select__hint" role="status">{{ t('competitionPlayers.cannotModifyPlayers') }}</p>
        <p v-else class="org-player-select__hint">{{ t('competitionPlayers.selectionHelp') }}</p>
      </div>
      <span v-if="mode !== 'edit' || (rosterLoaded && !rosterError)" class="org-player-select__count" aria-live="polite">
        <strong>{{ rosterCount }}</strong>
        <span>
          <template v-if="max">/ {{ max }} </template>{{ t('competitionPlayers.players') }}
        </span>
      </span>
    </div>

    <div v-if="mode === 'edit' && rosterLoading" class="org-player-select__roster-state" role="status">
      <span class="org-player-select__spinner" aria-hidden="true"></span>{{ t('competitionPlayers.loadingPlayers') }}
    </div>
    <div v-else-if="mode === 'edit' && rosterError" class="org-player-select__roster-error" role="alert">
      <span>{{ rosterError || t('competitionPlayers.failedToLoadPlayers') }}</span>
      <button type="button" :disabled="saving" @click="emit('retry-roster')">{{ t('competitionPlayers.retry') }}</button>
    </div>

    <template v-else>
      <div class="org-player-select__search-wrap">
        <label class="org-player-select__search-label" :for="`player-search-${mode}`">{{ t('competitionPlayers.searchPlayers') }}</label>
        <div class="org-player-select__search" :class="{ 'is-open': opened, 'is-disabled': !canInteract }">
          <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 5 5"></path></svg>
          <input
            :id="`player-search-${mode}`"
            ref="input"
            v-model="query"
            type="search"
            autocomplete="off"
            role="combobox"
            aria-autocomplete="list"
            aria-controls="org-player-results"
            :aria-expanded="opened"
            :placeholder="t('competitionPlayers.searchPlaceholder')"
            :disabled="!canInteract"
            @focus="openSearch"
            @click="openSearch"
            @keydown.esc="opened = false"
            @keydown.down.prevent="opened = true"
          >
          <button v-if="opened" type="button" class="org-player-select__close" :aria-label="t('competitionPlayers.closeSearch')" @click="opened = false">
            <svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5 5 10 10M15 5 5 15"></path></svg>
          </button>
        </div>

        <div v-if="opened && canInteract" id="org-player-results" class="org-player-select__results" role="listbox" :aria-label="t('competitionPlayers.searchResults')" aria-multiselectable="true">
          <div v-if="search.loading.value && !search.items.value.length" class="org-player-select__state" role="status">
            <span class="org-player-select__spinner" aria-hidden="true"></span>{{ t('competitionPlayers.loadingPlayers') }}
          </div>
          <div v-else-if="search.error.value && !search.items.value.length" class="org-player-select__state org-player-select__state--error" role="alert">
            <span>{{ t('competitionPlayers.searchFailed') }}</span>
            <button type="button" @click="search.retry">{{ t('competitionPlayers.retry') }}</button>
          </div>
          <EmptyState v-else-if="!search.items.value.length" :title="t('competitionPlayers.noPlayersFound')" :density="'compact'" />
          <template v-else>
            <button
              v-for="player in search.items.value"
              :key="player.id"
              type="button"
              role="option"
              class="org-player-select__option"
              :class="{ 'is-selected': selectedIds.has(String(player.id)), 'is-disabled': !selectedIds.has(String(player.id)) && capacityReached }"
              :aria-selected="selectedIds.has(String(player.id))"
              :disabled="!selectedIds.has(String(player.id)) && capacityReached"
              @click="togglePlayer(player)"
            >
              <img :src="player.image || '/images/player-placeholder.svg'" :alt="''" loading="lazy" @error="handleAvatarError">
              <span class="org-player-select__name"><bdi dir="auto">{{ player.name }}</bdi></span>
              <span class="org-player-select__indicator" aria-hidden="true">
                <svg v-if="selectedIds.has(String(player.id))" viewBox="0 0 20 20"><path d="m4 10 4 4 8-8"></path></svg>
                <svg v-else viewBox="0 0 20 20"><path d="M10 4v12M4 10h12"></path></svg>
              </span>
            </button>
            <div v-if="search.error.value" class="org-player-select__state org-player-select__state--error" role="alert">
              <span>{{ t('competitionPlayers.searchFailed') }}</span>
              <button type="button" @click="search.retry">{{ t('competitionPlayers.retry') }}</button>
            </div>
            <div v-if="search.page.value < search.totalPages.value" class="org-player-select__more-row">
              <button type="button" :disabled="search.loading.value" @click="search.loadMore">
                {{ search.loading.value ? t('competitionPlayers.loadingPlayers') : t('competitionPlayers.loadMore') }}
              </button>
            </div>
            <p v-if="capacityReached" class="org-player-select__capacity" role="status">{{ t('competitionPlayers.maximumPlayersReached') }}</p>
          </template>
        </div>
      </div>

      <div class="org-player-select__selected-heading">
        <strong>{{ t('competitionPlayers.selectedPlayers') }}</strong>
        <span>{{ t('competitionPlayers.selectedCount', { count: selectedCount }) }}</span>
      </div>
      <div v-if="selectedPlayers.length" class="org-player-select__selected">
        <div v-for="player in selectedPlayers" :key="player.id" class="org-player-select__chip">
          <img :src="player.image || '/images/player-placeholder.svg'" alt="" loading="lazy" @error="handleAvatarError">
          <span><bdi dir="auto">{{ player.name }}</bdi></span>
          <button v-if="canInteract" type="button" :aria-label="`${t('competitionPlayers.removePlayer')} ${player.name}`" @click="removePlayer(player)">
            <svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5 5 10 10M15 5 5 15"></path></svg>
          </button>
        </div>
      </div>
      <EmptyState v-else :title="t('competitionPlayers.noSelectedPlayers')" :density="'compact'" />

      <div v-if="mode === 'edit' && rosterChanged" class="org-player-select__diff" aria-live="polite">
        <span v-if="playersToAdd">{{ t('competitionPlayers.playersToAdd', { count: playersToAdd }) }}</span>
        <span v-if="playersToRemove">{{ t('competitionPlayers.playersToRemove', { count: playersToRemove }) }}</span>
        <button type="button" :disabled="saving" @click="emit('undo')">{{ t('competitionPlayers.undoChanges') }}</button>
      </div>
      <p v-if="capacityReached && mode === 'create'" class="org-player-select__capacity" role="status">{{ t('competitionPlayers.maximumPlayersReached') }}</p>
    </template>
  </section>
</template>

<style scoped>
.org-player-select {
  position: relative;
  display: grid;
  gap: 18px;
  margin: 22px 0;
  border: 1px solid var(--border-subtle);
  border-radius: 14px;
  padding: clamp(18px, 2.8vw, 25px);
  background: linear-gradient(135deg, color-mix(in srgb, var(--surface-2) 46%, var(--surface-1)), var(--surface-1) 68%);
  box-shadow: var(--shadow-sm);
  color: var(--text-primary);
}
.org-player-select::before {
  position: absolute;
  inset-block: 17px;
  inset-inline-start: 0;
  width: 3px;
  border-radius: 0 4px 4px 0;
  background: linear-gradient(180deg, var(--accent-primary), color-mix(in srgb, var(--accent-primary) 28%, transparent));
  content: '';
}
.org-player-select__heading,
.org-player-select__selected-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 14px;
}
.org-player-select__heading-copy { min-width: 0; }
.org-player-select__heading h2 {
  display: flex;
  align-items: center;
  gap: 11px;
  margin: 0;
  color: var(--text-primary);
  font-size: 18px;
  line-height: 1.3;
  font-weight: 800;
  letter-spacing: -.025em;
}
.org-player-select__title-icon {
  display: grid;
  width: 38px;
  height: 38px;
  flex: 0 0 38px;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--accent-primary) 23%, var(--border-subtle));
  border-radius: 11px;
  color: var(--accent-text);
  background: color-mix(in srgb, var(--accent-primary) 8%, var(--surface-1));
}
.org-player-select__title-icon svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.org-player-select__hint { max-width: 58ch; margin-block-start: 7px; margin-inline-start: 49px; color: var(--text-secondary); font-size: 12px; line-height: 1.55; }
.org-player-select__count {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 9px;
  min-height: 42px;
  border: 1px solid color-mix(in srgb, var(--accent-primary) 24%, var(--border-subtle));
  border-radius: 10px;
  padding: 5px 11px;
  color: var(--text-secondary);
  background: color-mix(in srgb, var(--accent-primary) 6%, var(--surface-1));
  box-shadow: inset 0 1px 0 color-mix(in srgb, var(--surface-1) 55%, transparent);
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
}
.org-player-select__count strong { color: var(--accent-text); font-size: 18px; font-variant-numeric: tabular-nums; letter-spacing: -.04em; }
.org-player-select__count > span { padding-inline-start: 9px; border-inline-start: 1px solid var(--border-subtle); }
.org-player-select__search-wrap { position: relative; }
.org-player-select__search-label { display: block; margin-bottom: 8px; color: var(--text-secondary); font-size: 11px; font-weight: 750; }
.org-player-select__search {
  display: flex;
  align-items: center;
  gap: 11px;
  min-height: 49px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  padding: 0 13px;
  background: var(--surface-input);
  transition: border-color .16s ease, box-shadow .16s ease, background .16s ease;
}
.org-player-select__search.is-open { border-color: var(--accent-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-primary) 12%, transparent); }
.org-player-select__search.is-disabled { opacity: .65; }
.org-player-select__search > svg { width: 17px; height: 17px; flex: 0 0 17px; fill: none; stroke: var(--text-secondary); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.org-player-select__search input { width: 100%; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--text-primary); font: inherit; font-size: 13px; }
.org-player-select__search input::placeholder { color: var(--text-tertiary, var(--text-secondary)); opacity: .8; }
.org-player-select__close { display: grid; width: 27px; height: 27px; flex: 0 0 27px; place-items: center; border: 1px solid var(--border-subtle); border-radius: 8px; color: var(--text-secondary); background: var(--surface-1); cursor: pointer; }
.org-player-select__close svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
.org-player-select__results { position: absolute; z-index: 12; inset-inline: 0; top: calc(100% + 7px); max-height: min(310px, 45vh); overflow-y: auto; border: 1px solid var(--border-subtle); border-radius: 11px; padding: 6px; background: var(--surface-1); box-shadow: var(--shadow-lg, var(--shadow-sm)); }
.org-player-select__option { display: flex; width: 100%; align-items: center; gap: 11px; border: 1px solid transparent; border-radius: 8px; padding: 8px; text-align: start; background: transparent; color: var(--text-primary); cursor: pointer; transition: border-color .15s ease, background .15s ease; }
.org-player-select__option:hover, .org-player-select__option:focus-visible { border-color: var(--border-subtle); background: var(--surface-2); outline: none; }
.org-player-select__option.is-selected { background: color-mix(in srgb, var(--accent-primary) 8%, var(--surface-2)); }
.org-player-select__option.is-disabled { opacity: .48; cursor: not-allowed; }
.org-player-select__option img, .org-player-select__chip img { width: 36px; height: 36px; flex: 0 0 36px; border: 1px solid var(--border-subtle); border-radius: 50%; object-fit: cover; background: var(--surface-2); }
.org-player-select__name { flex: 1; min-width: 0; font-size: 13px; font-weight: 700; }
.org-player-select__indicator { display: grid; width: 25px; height: 25px; flex: 0 0 25px; place-items: center; border: 1px solid var(--border-strong); border-radius: 8px; color: var(--text-secondary); background: var(--surface-1); transition: border-color .15s ease, color .15s ease, background .15s ease; }
.org-player-select__indicator svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.org-player-select__option.is-selected .org-player-select__indicator { border-color: var(--accent-primary); color: var(--on-accent); background: var(--accent-primary); }
.org-player-select__state, .org-player-select__roster-state, .org-player-select__roster-error { display: flex; align-items: center; gap: 9px; padding: 12px; color: var(--text-secondary); font-size: 12px; }
.org-player-select__roster-state, .org-player-select__roster-error { border: 1px dashed var(--border-subtle); border-radius: 9px; }
.org-player-select__state--error, .org-player-select__roster-error { color: var(--text-primary); }
.org-player-select__state button, .org-player-select__roster-error button, .org-player-select__more-row button { border: 0; padding: 3px 0; color: var(--accent-text); background: transparent; font: inherit; font-weight: 800; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
.org-player-select__roster-error { justify-content: space-between; }
.org-player-select__spinner { width: 15px; height: 15px; flex: 0 0 15px; border: 2px solid var(--border-subtle); border-top-color: var(--accent-primary); border-radius: 50%; animation: player-select-spin .7s linear infinite; }
.org-player-select__selected-heading { align-items: center; border-top: 1px solid var(--border-subtle); padding-top: 15px; color: var(--text-primary); font-size: 12px; }
.org-player-select__selected-heading span { color: var(--text-secondary); font-weight: 600; }
.org-player-select__selected { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 205px), 1fr)); gap: 8px; }
.org-player-select__chip { display: inline-flex; min-width: 0; align-items: center; gap: 9px; max-width: 100%; border: 1px solid var(--border-subtle); border-radius: 10px; padding: 6px 7px; background: linear-gradient(115deg, var(--surface-2), color-mix(in srgb, var(--surface-1) 75%, var(--surface-2))); box-shadow: inset 0 1px 0 color-mix(in srgb, var(--surface-1) 45%, transparent); }
.org-player-select__chip img { width: 31px; height: 31px; flex-basis: 31px; }
.org-player-select__chip > span { flex: 1; min-width: 0; overflow: hidden; color: var(--text-primary); font-size: 11px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.org-player-select__chip button { display: grid; width: 25px; height: 25px; flex: 0 0 25px; place-items: center; border: 1px solid transparent; border-radius: 7px; color: var(--text-secondary); background: transparent; cursor: pointer; transition: border-color .15s ease, color .15s ease, background .15s ease; }
.org-player-select__chip button svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
.org-player-select__chip button:hover { border-color: color-mix(in srgb, var(--danger) 25%, var(--border-subtle)); color: var(--danger); background: color-mix(in srgb, var(--danger) 7%, var(--surface-1)); }
.org-player-select__more-row { display: grid; place-items: center; padding: 9px; }
.org-player-select__capacity { margin: 0; color: var(--text-secondary); font-size: 11px; }
.org-player-select__diff { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; border-top: 1px solid var(--border-subtle); padding-top: 13px; color: var(--text-secondary); font-size: 11px; }
.org-player-select__diff button { margin-inline-start: auto; border: 0; padding: 4px 0; color: var(--accent-text); background: transparent; font: inherit; font-weight: 800; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
.org-player-select button:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
@keyframes player-select-spin { to { transform: rotate(360deg); } }
@media (max-width: 540px) {
  .org-player-select { gap: 16px; padding: 17px; }
  .org-player-select__heading { flex-direction: column; }
  .org-player-select__count { align-self: flex-start; }
  .org-player-select__hint { margin-inline-start: 0; }
  .org-player-select__diff button { margin-inline-start: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .org-player-select__spinner { animation-duration: 1.5s; }
  .org-player-select__search, .org-player-select__option, .org-player-select__indicator, .org-player-select__chip button { transition: none; }
}
</style>
