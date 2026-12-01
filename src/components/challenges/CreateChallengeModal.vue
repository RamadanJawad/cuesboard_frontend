<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useStore } from 'vuex';
import { playersService } from '../../services/modules/players.service.js';
import { buildChallengeCreatePayload, supportedChallengeDisciplines, validateChallengeCreateForm } from '../../utils/challengeForm.js';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  playerProfileId: { type: [String, Number], default: '' },
});
const emit = defineEmits(['close', 'created']);
const store = useStore();
const { t, locale } = useI18n();
const dialog = ref(null);
const search = ref('');
const players = ref([]);
const playerLoading = ref(false);
const playerError = ref('');
const selectedPlayer = ref(null);
const playerSearchPage = ref(1);
const catalogError = ref('');
const catalogLoading = ref(false);
const submitting = ref(false);
const requestError = ref('');
const requestPayload = ref(null);
const requestUncertain = ref(false);
const form = ref({ discipline: '', winConditionType: '', value: '', breakFormat: '', unitTarget: null, rackVariant: '' });
const unitTargetChanged = ref(false);
let searchTimer = null;
let returnFocusTarget = null;

const catalog = computed(() => supportedChallengeDisciplines(store.getters['competitionDisciplines/items']));
const selectedDiscipline = computed(() => catalog.value.find((item) => item.name === form.value.discipline) || null);
const scoringProfile = computed(() => selectedDiscipline.value?.scoringProfile || {});
const manualPoints = computed(() => scoringProfile.value.result_entry === 'manual_unit_points');
const bankPool = computed(() => form.value.discipline === 'Bank Pool');
const validationError = computed(() => {
  const result = validateChallengeCreateForm({
    playerProfileId: props.playerProfileId,
    player2Id: selectedPlayer.value?.id,
    discipline: selectedDiscipline.value,
    scoringProfile: scoringProfile.value,
    winConditionType: form.value.winConditionType,
    value: form.value.value,
    breakFormat: form.value.breakFormat,
    unitTarget: form.value.unitTarget,
    rackVariant: form.value.rackVariant,
  });
  return ({ self: t('challenges.selfSelection'), positive: t('challenges.validationPositive'), odd: t('challenges.validationOdd'), target: t('challenges.validationPositive'), variant: t('challenges.createError') })[result] || (result ? t('challenges.createError') : '');
});
const canSubmit = computed(() => !validationError.value && !submitting.value && !playerLoading.value && !catalogLoading.value);

function clearPendingSubmission() {
  requestPayload.value = null;
  requestUncertain.value = false;
}

async function loadPlayers() {
  playerLoading.value = true;
  playerError.value = '';
  try {
    const result = await playersService.list({ page: 1, perPage: 8, search: search.value.trim() });
    players.value = (result.items || []).filter((player) => String(player.id) !== String(props.playerProfileId));
  } catch (error) {
    playerError.value = error?.message || t('challenges.playerSearchError');
  } finally {
    playerLoading.value = false;
  }
}

function schedulePlayerSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadPlayers, 250);
}

function selectPlayer(player) {
  if (String(player?.id) === String(props.playerProfileId)) return;
  selectedPlayer.value = player;
  clearPendingSubmission();
}

function updateForm(key, value) {
  if (key === 'unitTarget') unitTargetChanged.value = true;
  if (key === 'rackVariant' && !unitTargetChanged.value) {
    form.value = { ...form.value, rackVariant: value, unitTarget: value === 'full_15_ball' ? 8 : 5 };
    clearPendingSubmission();
    return;
  }
  form.value = { ...form.value, [key]: value };
  clearPendingSubmission();
}

watch(() => props.modelValue, async (open, wasOpen) => {
  if (!open) {
    if (wasOpen) requestAnimationFrame(() => returnFocusTarget?.focus?.());
    return;
  }
  returnFocusTarget = document.activeElement;
  requestError.value = '';
  playerError.value = '';
  catalogError.value = '';
  catalogLoading.value = true;
  try {
    await store.dispatch('competitionDisciplines/fetch');
  } catch (error) {
    catalogError.value = error?.message || t('competitionGameCatalog.error');
  } finally {
    catalogLoading.value = false;
  }
  const defaults = defaultScoringOptions(scoringProfile.value);
  unitTargetChanged.value = false;
  form.value = { discipline: '', winConditionType: '', value: '', breakFormat: '', unitTarget: defaults.unitTarget ?? null, rackVariant: defaults.rackVariant || '' };
  selectedPlayer.value = null;
  search.value = '';
  players.value = [];
  clearPendingSubmission();
  await loadPlayers();
  requestAnimationFrame(() => dialog.value?.focus());
}, { immediate: true });

watch(selectedDiscipline, (item) => {
  const defaults = defaultScoringOptions(item?.scoringProfile);
  unitTargetChanged.value = false;
  form.value = {
    ...form.value,
    unitTarget: defaults.unitTarget ?? null,
    rackVariant: defaults.rackVariant || '',
  };
  clearPendingSubmission();
});

onBeforeUnmount(() => clearTimeout(searchTimer));

function handleDialogKeydown(event) {
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    close();
    return;
  }
  if (event.key !== 'Tab') return;
  const focusable = [...(dialog.value?.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])') || [])]
    .filter((element) => element.getClientRects().length > 0);
  if (!focusable.length) { event.preventDefault(); dialog.value?.focus(); return; }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.value)) {
    event.preventDefault(); last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault(); first.focus();
  }
}

function buildPayload() {
  return buildChallengeCreatePayload({
    player2Id: selectedPlayer.value.id,
    discipline: selectedDiscipline.value,
    scoringProfile: scoringProfile.value,
    winConditionType: form.value.winConditionType,
    value: form.value.value,
    breakFormat: form.value.breakFormat,
    unitTarget: form.value.unitTarget,
    rackVariant: form.value.rackVariant,
  });
}

async function submit() {
  requestError.value = '';
  if (!canSubmit.value && !requestUncertain.value) return;
  if (!requestPayload.value) {
    requestPayload.value = buildPayload();
  }
  submitting.value = true;
  try {
    const result = await store.dispatch('challenges/create', requestPayload.value);
    // challengesService unwraps the Laravel envelope, whose data contains `challenge`.
    const challenge = result?.challenge;
    if (challenge?.id == null) throw new Error(t('challenges.createError'));
    emit('created', challenge);
    emit('close');
  } catch (error) {
    const status = Number(error?.status);
    requestUncertain.value = !Number.isFinite(status) || status === 0 || status === 408 || status === 429 || status >= 500;
    requestError.value = error?.payload?.errors?.player_profile?.[0]
      || error?.payload?.errors?.player_2_id?.[0]
      || error?.payload?.errors?.discipline?.[0]
      || error?.payload?.message
      || error?.message
      || t('challenges.createError');
    if (!requestUncertain.value) clearPendingSubmission();
  } finally {
    submitting.value = false;
  }
}

function close() { if (!submitting.value && !requestUncertain.value) emit('close'); }
function initials(player) {
  return String(player?.name || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0]).join('').toLocaleUpperCase(locale.value);
}
</script>

<template>
  <div v-if="modelValue" class="challenge-dialog-scrim" @click.self="close">
    <section ref="dialog" class="challenge-dialog" role="dialog" aria-modal="true" aria-labelledby="challenge-create-title" tabindex="-1" :dir="locale.startsWith('ar') ? 'rtl' : 'ltr'" @keydown="handleDialogKeydown">
      <header class="challenge-dialog__header">
        <div><h2 id="challenge-create-title">{{ t('challenges.createTitle') }}</h2><p>{{ t('challenges.createDescription') }}</p></div>
        <button class="challenge-icon-button" type="button" :disabled="submitting || requestUncertain" :aria-label="t('common.actions.close')" @click="close"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
      </header>

      <form class="challenge-form" @submit.prevent="submit">
        <fieldset class="challenge-fieldset">
          <legend>{{ t('challenges.choosePlayer') }}</legend>
          <label class="challenge-search"><svg aria-hidden="true"><use href="#i-search" /></svg><input v-model="search" type="search" autocomplete="off" :disabled="catalogLoading" :placeholder="t('challenges.searchPlaceholder')" :aria-label="t('challenges.searchPlayer')" @input="schedulePlayerSearch"></label>
          <div v-if="selectedPlayer" class="challenge-selected-player"><span class="challenge-player-avatar"><img v-if="selectedPlayer.image" :src="selectedPlayer.image" alt="" /><b v-else>{{ initials(selectedPlayer) }}</b></span><span><small>{{ t('challenges.selectedPlayer') }}</small><strong>{{ selectedPlayer.name }}</strong></span><button type="button" :aria-label="t('common.actions.remove')" @click="selectedPlayer = null; clearPendingSubmission()">{{ t('common.actions.remove') }}</button></div>
          <p v-if="catalogLoading" class="challenge-field-note" role="status">{{ t('challenges.loading') }}</p>
          <p v-else-if="playerError" class="challenge-field-error" role="alert">{{ playerError }}</p>
          <p v-else-if="playerLoading" class="challenge-field-note" role="status">{{ t('challenges.searchPlayer') }}…</p>
          <div v-else-if="!players.length && !selectedPlayer" class="challenge-player-empty">{{ t('challenges.noPlayers') }}</div>
          <div v-else class="challenge-player-results" role="listbox" :aria-label="t('challenges.searchPlayer')">
            <button v-for="player in players" :key="player.id" type="button" role="option" :aria-selected="String(selectedPlayer?.id) === String(player.id)" @click="selectPlayer(player)">
              <span class="challenge-player-avatar"><img v-if="player.image" :src="player.image" alt="" loading="lazy" /><b v-else>{{ initials(player) }}</b></span><span><strong>{{ player.name || t('common.labels.player') }}</strong><small>{{ [player.country, player.city].filter(Boolean).join(' · ') || '—' }}</small></span><svg aria-hidden="true"><use href="#i-arrow" /></svg>
            </button>
          </div>
        </fieldset>

        <div class="challenge-form-grid">
          <label class="challenge-field challenge-field--wide"><span>{{ t('challenges.disciplineLabel') }}</span><select :value="form.discipline" :disabled="catalogLoading || !!catalogError" @change="updateForm('discipline', $event.target.value)"><option value="">{{ t('challenges.selectDiscipline') }}</option><option v-for="item in catalog" :key="item.id" :value="item.name">{{ item.name }}</option></select><small v-if="catalogError" class="challenge-field-error">{{ catalogError }}</small></label>
          <label class="challenge-field"><span>{{ t('challenges.winConditionType') }}</span><select :value="form.winConditionType" :disabled="catalogLoading" @change="updateForm('winConditionType', $event.target.value)"><option value="">{{ t('challenges.winConditionType') }}</option><option value="best_of">{{ t('challenges.bestOf', { count: '…' }) }}</option><option value="race_to">{{ t('challenges.raceTo', { count: '…' }) }}</option></select></label>
          <label class="challenge-field"><span>{{ t(form.winConditionType === 'race_to' ? 'challenges.raceToValue' : 'challenges.bestOfValue') }}</span><input :value="form.value" :disabled="catalogLoading" type="number" min="1" step="1" inputmode="numeric" @input="updateForm('value', $event.target.value)" /></label>
          <label class="challenge-field challenge-field--wide"><span>{{ t('challenges.breakFormatLabel') }}</span><select :value="form.breakFormat" :disabled="catalogLoading" @change="updateForm('breakFormat', $event.target.value)"><option value="">{{ t('challenges.breakFormatLabel') }}</option><option value="winner_break">{{ t('challenges.winnerBreak') }}</option><option value="alternate_break">{{ t('challenges.alternateBreak') }}</option></select></label>
          <template v-if="manualPoints">
            <h3 class="challenge-form-subheading">{{ t('challenges.scoringOptions') }}</h3>
            <label class="challenge-field"><span>{{ t('challenges.unitTarget') }}</span><input :value="form.unitTarget ?? ''" type="number" min="1" max="1000" step="1" inputmode="numeric" @input="updateForm('unitTarget', $event.target.value === '' ? '' : Number($event.target.value))" /></label>
            <label v-if="bankPool" class="challenge-field"><span>{{ t('challenges.rackVariant') }}</span><select :value="form.rackVariant" @change="updateForm('rackVariant', $event.target.value)"><option value="short_9_ball">{{ t('challenges.shortRack') }}</option><option value="full_15_ball">{{ t('challenges.fullRack') }}</option></select></label>
          </template>
        </div>
        <p v-if="requestError" class="challenge-form-error" role="alert">{{ requestError }}</p>
        <p class="challenge-form-note">{{ t('challenges.immediateNotice') }}</p>
        <footer class="challenge-dialog__actions"><button type="button" class="challenge-button challenge-button--quiet" :disabled="submitting || requestUncertain" @click="close">{{ t('common.actions.cancel') }}</button><button type="submit" class="challenge-button challenge-button--primary" :disabled="!canSubmit && !requestUncertain">{{ submitting ? t('challenges.creating') : requestUncertain ? t('challenges.retry') : t('challenges.createSubmit') }}</button></footer>
      </form>
    </section>
  </div>
</template>

<style scoped>
.challenge-dialog-scrim { position: fixed; z-index: 100; inset: 0; display: grid; place-items: center; overflow-y: auto; padding: 24px; background: color-mix(in srgb, var(--bg-base) 24%, rgba(13, 10, 12, .72)); backdrop-filter: blur(12px) saturate(.82); }
.challenge-dialog { position: relative; width: min(100%, 660px); max-height: min(92vh, 900px); overflow: auto; border: 1px solid color-mix(in srgb, var(--border-subtle) 78%, var(--color-accent)); border-radius: 22px; padding: clamp(20px, 3.3vw, 32px); color: var(--text-primary); background: linear-gradient(145deg, color-mix(in srgb, var(--surface-1) 96%, var(--color-accent)) 0%, var(--surface-1) 42%); box-shadow: 0 32px 90px color-mix(in srgb, var(--text-primary) 25%, transparent), inset 0 1px 0 color-mix(in srgb, var(--surface-1) 90%, white); outline: none; }
.challenge-dialog::before { position: absolute; inset: 0 22px auto; height: 2px; border-radius: 0 0 2px 2px; background: linear-gradient(90deg, transparent, var(--color-accent), transparent); content: ''; opacity: .55; }
.challenge-dialog__header { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; margin-bottom: 23px; }
.challenge-dialog__header h2 { margin: 0; font-size: clamp(23px, 3vw, 30px); font-weight: 780; letter-spacing: -.045em; line-height: 1.12; }
.challenge-dialog__header p { max-width: 46ch; margin: 8px 0 0; color: var(--text-secondary); font-size: 13px; line-height: 1.55; }
.challenge-icon-button { display: grid; width: 40px; height: 40px; flex: 0 0 40px; place-items: center; border: 1px solid var(--border-subtle); border-radius: 13px; color: var(--text-secondary); background: color-mix(in srgb, var(--surface-2) 82%, transparent); cursor: pointer; transition: color .18s ease, border-color .18s ease, background .18s ease, transform .18s ease; }
.challenge-icon-button:hover:not(:disabled) { transform: translateY(-1px); border-color: color-mix(in srgb, var(--color-accent) 46%, var(--border-subtle)); color: var(--color-accent); background: var(--surface-2); }
.challenge-icon-button:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.challenge-icon-button:disabled { opacity: .5; cursor: not-allowed; }
.challenge-icon-button svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-width: 1.8; }
.challenge-form { display: grid; gap: 16px; }
.challenge-fieldset { min-width: 0; margin: 0; border: 1px solid var(--border-subtle); border-radius: 16px; padding: 13px 14px 14px; background: color-mix(in srgb, var(--surface-2) 56%, var(--surface-1)); }
.challenge-fieldset legend { margin-inline-start: 2px; padding-inline: 5px; color: var(--text-primary); font-size: 12px; font-weight: 750; }
.challenge-search { display: flex; height: 46px; align-items: center; gap: 10px; border: 1px solid var(--border-subtle); border-radius: 11px; padding-inline: 13px; color: var(--text-muted); background: var(--bg-base); transition: border-color .18s ease, box-shadow .18s ease, background .18s ease; }
.challenge-search:focus-within { border-color: var(--color-accent); background: var(--surface-1); box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-accent) 13%, transparent); }
.challenge-search svg { width: 17px; height: 17px; flex: 0 0 17px; fill: none; stroke: currentColor; stroke-width: 1.8; }
.challenge-search input { width: 100%; min-width: 0; border: 0; outline: 0; color: var(--text-primary); background: transparent; font: inherit; font-size: 13px; }
.challenge-player-results { display: grid; max-height: 210px; overflow: auto; margin-top: 8px; border: 1px solid var(--border-subtle); border-radius: 12px; background: var(--surface-1); }
.challenge-player-results button { display: flex; min-width: 0; align-items: center; gap: 11px; border: 0; padding: 10px 11px; color: var(--text-primary); background: transparent; text-align: start; cursor: pointer; transition: background .16s ease; }
.challenge-player-results button + button { border-top: 1px solid var(--border-subtle); }
.challenge-player-results button:hover, .challenge-player-results button[aria-selected="true"] { background: color-mix(in srgb, var(--color-accent) 7%, var(--surface-1)); }
.challenge-player-results button:focus-visible { position: relative; z-index: 1; outline: 2px solid var(--focus-ring); outline-offset: -2px; }
.challenge-player-results button > span:nth-child(2), .challenge-selected-player > span:nth-child(2) { display: grid; min-width: 0; gap: 3px; }
.challenge-player-results button strong, .challenge-selected-player strong { overflow: hidden; font-size: 13px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.challenge-player-results button small, .challenge-selected-player small { color: var(--text-muted); font-size: 11px; }
.challenge-player-results button > svg { width: 16px; height: 16px; flex: 0 0 16px; margin-inline-start: auto; color: var(--text-muted); fill: none; stroke: currentColor; stroke-width: 1.8; }
.challenge-player-avatar { display: grid; width: 40px; height: 40px; flex: 0 0 40px; place-items: center; overflow: hidden; border: 1px solid color-mix(in srgb, var(--color-accent) 22%, var(--border-subtle)); border-radius: 50%; color: var(--color-accent); background: color-mix(in srgb, var(--color-accent) 7%, var(--surface-2)); font-size: 11px; font-weight: 800; }
.challenge-player-avatar img { display: block; width: 100%; height: 100%; min-width: 0; min-height: 0; border-radius: inherit; object-fit: cover; object-position: center; }
.challenge-selected-player { display: flex; align-items: center; gap: 10px; margin-top: 8px; border: 1px solid color-mix(in srgb, var(--color-accent) 38%, var(--border-subtle)); border-radius: 12px; padding: 9px 10px; background: color-mix(in srgb, var(--color-accent) 7%, var(--surface-1)); }
.challenge-selected-player button { margin-inline-start: auto; border: 0; border-radius: 8px; padding: 7px 9px; color: var(--color-accent); background: color-mix(in srgb, var(--color-accent) 8%, var(--surface-1)); font: inherit; font-size: 11px; font-weight: 700; cursor: pointer; }
.challenge-selected-player button:hover { background: color-mix(in srgb, var(--color-accent) 14%, var(--surface-1)); }
.challenge-player-empty, .challenge-field-note { margin: 9px 1px 0; color: var(--text-muted); font-size: 12px; line-height: 1.45; }
.challenge-player-empty { border: 1px dashed var(--border-subtle); border-radius: 10px; padding: 10px 11px; background: color-mix(in srgb, var(--surface-1) 75%, transparent); }
.challenge-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 14px 13px; border: 1px solid var(--border-subtle); border-radius: 16px; padding: 15px; background: color-mix(in srgb, var(--surface-2) 48%, var(--surface-1)); }
.challenge-field { display: grid; align-content: start; gap: 7px; min-width: 0; color: var(--text-secondary); font-size: 11px; font-weight: 700; }
.challenge-field--wide { grid-column: 1 / -1; }
.challenge-field input, .challenge-field select { box-sizing: border-box; width: 100%; min-width: 0; height: 44px; border: 1px solid var(--border-subtle); border-radius: 10px; padding: 0 12px; color: var(--text-primary); background: var(--bg-base); font: inherit; font-size: 13px; transition: border-color .18s ease, box-shadow .18s ease, background .18s ease; }
.challenge-field input:hover, .challenge-field select:hover { border-color: color-mix(in srgb, var(--color-accent) 36%, var(--border-subtle)); }
.challenge-field input:focus, .challenge-field select:focus { border-color: var(--color-accent); outline: 0; background: var(--surface-1); box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-accent) 12%, transparent); }
.challenge-field input:disabled, .challenge-field select:disabled { opacity: .62; cursor: not-allowed; }
.challenge-field-error, .challenge-form-error { color: var(--danger, #b83a4b); font-size: 12px; }
.challenge-form-error { margin: 0; border: 1px solid color-mix(in srgb, var(--danger, #b83a4b) 26%, var(--border-subtle)); border-radius: 10px; padding: 10px 12px; background: color-mix(in srgb, var(--danger, #b83a4b) 7%, var(--surface-1)); }
.challenge-form-subheading { grid-column: 1 / -1; margin: 1px 0 -2px; border-top: 1px solid var(--border-subtle); padding-top: 12px; color: var(--text-primary); font-size: 12px; }
.challenge-form-note { margin: -2px 1px 0; color: var(--text-muted); font-size: 11px; line-height: 1.45; }
.challenge-dialog__actions { display: flex; justify-content: flex-end; gap: 9px; border-top: 1px solid var(--border-subtle); padding-top: 15px; }
.challenge-button { min-height: 43px; border: 1px solid var(--border-subtle); border-radius: 10px; padding: 0 16px; font: inherit; font-size: 12px; font-weight: 750; cursor: pointer; transition: transform .16s ease, box-shadow .16s ease, border-color .16s ease, background .16s ease; }
.challenge-button:hover:not(:disabled) { transform: translateY(-1px); }
.challenge-button:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.challenge-button:disabled { opacity: .5; cursor: not-allowed; }
.challenge-button--quiet { color: var(--text-secondary); background: var(--surface-2); }
.challenge-button--quiet:hover:not(:disabled) { border-color: var(--border-subtle); background: color-mix(in srgb, var(--surface-2) 70%, var(--color-accent)); }
.challenge-button--primary { border-color: var(--color-accent); color: var(--on-accent, #fff); background: var(--color-accent); box-shadow: 0 7px 18px color-mix(in srgb, var(--color-accent) 23%, transparent); }
.challenge-button--primary:hover:not(:disabled) { box-shadow: 0 10px 22px color-mix(in srgb, var(--color-accent) 30%, transparent); }
@media (max-width: 560px) { .challenge-dialog-scrim { align-items: end; padding: 0; }.challenge-dialog { max-height: 94vh; border-radius: 20px 20px 0 0; padding: 20px 16px max(22px, env(safe-area-inset-bottom)); }.challenge-dialog__header { gap: 14px; margin-bottom: 18px; }.challenge-dialog__header p { font-size: 12px; }.challenge-form { gap: 13px; }.challenge-fieldset, .challenge-form-grid { border-radius: 13px; padding: 12px; }.challenge-form-grid { gap: 12px 9px; }.challenge-field { font-size: 10px; }.challenge-field input, .challenge-field select { height: 42px; font-size: 12px; }.challenge-dialog__actions { position: sticky; bottom: calc(-1 * max(22px, env(safe-area-inset-bottom))); margin: 0 -16px calc(-1 * max(22px, env(safe-area-inset-bottom))); padding: 12px 16px max(18px, env(safe-area-inset-bottom)); background: color-mix(in srgb, var(--surface-1) 94%, transparent); backdrop-filter: blur(12px); }.challenge-button { flex: 1; } }
@media (max-width: 420px) { .challenge-form-grid { grid-template-columns: minmax(0, 1fr); }.challenge-field--wide { grid-column: 1; } }
@media (prefers-reduced-motion: reduce) { .challenge-icon-button, .challenge-player-results button, .challenge-field input, .challenge-field select, .challenge-button { transition: none; } }
</style>
