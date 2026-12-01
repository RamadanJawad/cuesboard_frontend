<script setup>
import { computed, nextTick, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  match: { type: Object, required: true },
  discipline: { type: String, default: '' },
  saving: { type: Boolean, default: false },
  error: { type: String, default: '' },
});
const emit = defineEmits(['close', 'submit']);
const { t } = useI18n();
const selectedId = ref('');
const firstRadio = ref(null);
const players = computed(() => (props.match.players || [props.match.player1, props.match.player2])
  .filter((player) => player && player.id != null));
const roundLabel = computed(() => props.match.roundKey
  ? t(`organizer.pages.tournament.${props.match.roundKey}`)
  : props.match.round || '');
const winnerName = computed(() => players.value.find((player) => String(player.id) === selectedId.value)?.name || '');

onMounted(() => nextTick(() => firstRadio.value?.focus()));
function choose(player) {
  selectedId.value = String(player.id);
}
function submit() {
  if (!selectedId.value || props.saving) return;
  emit('submit', Number.isNaN(Number(selectedId.value)) ? selectedId.value : Number(selectedId.value));
}
function onKeydown(event) {
  if (event.key === 'Escape' && !props.saving) emit('close');
  if (event.key !== 'Tab') return;
  const focusable = [...event.currentTarget.querySelectorAll('button:not(:disabled), input[type="radio"]:not(:disabled)')];
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
</script>

<template>
  <div class="winner-dialog-backdrop" @click.self="!saving && emit('close')" @keydown="onKeydown">
    <section class="winner-dialog" role="dialog" aria-modal="true" aria-labelledby="winner-dialog-title" aria-describedby="winner-dialog-description">
      <header class="winner-dialog__header">
        <span class="winner-dialog__trophy" aria-hidden="true"><svg class="org-icon"><use href="#i-trophy" /></svg></span>
        <div class="winner-dialog__heading">
          <h2 id="winner-dialog-title">{{ t('organizer.matchWinner.title') }}</h2>
          <p id="winner-dialog-description">{{ t('organizer.matchWinner.description') }}</p>
        </div>
        <button class="winner-dialog__close" type="button" :aria-label="t('common.actions.close')" :disabled="saving" @click="emit('close')">×</button>
      </header>

      <div class="winner-dialog__match-info">
        <span><small>{{ t('organizer.pages.tournament.match') }}</small><strong>#<bdi dir="ltr">{{ match.matchNumber }}</bdi></strong></span>
        <span><small>{{ t('organizer.common.round') }}</small><strong>{{ roundLabel }}</strong></span>
        <span><small>{{ t('organizer.common.status') }}</small><strong>{{ t(`organizer.status.${match.apiStatus === 'in_progress' ? 'inProgress' : match.apiStatus || match.status}`) }}</strong></span>
        <span v-if="discipline"><small>{{ t('organizer.common.gameType') }}</small><strong>{{ discipline }}</strong></span>
      </div>

      <fieldset class="winner-dialog__selection" role="radiogroup" :aria-label="t('organizer.matchWinner.choosePlayer')" :disabled="saving">
        <legend>{{ t('organizer.matchWinner.choosePlayer') }}</legend>
        <div class="winner-dialog__players" :class="{ 'is-bye': players.length === 1 }">
          <template v-for="(player, index) in players" :key="player.id">
            <label class="winner-player" :class="{ 'is-selected': selectedId === String(player.id) }">
              <input
                :ref="index === 0 ? (el) => { firstRadio = el } : undefined"
                v-model="selectedId"
                type="radio"
                name="match-winner"
                :value="String(player.id)"
                :aria-label="t('organizer.matchWinner.selectPlayer', { player: player.name || player.full_name })"
              >
              <span class="winner-player__avatar">
                <img v-if="player.image" :src="player.image" :alt="''">
                <span v-else aria-hidden="true">{{ (player.name || player.full_name || '?').trim().charAt(0).toUpperCase() }}</span>
              </span>
              <span class="winner-player__identity">
                <small>{{ t(index === 0 ? 'organizer.pages.tournament.player1' : 'organizer.pages.tournament.player2') }}</small>
                <strong>{{ player.name || player.full_name || t('organizer.common.player') }}</strong>
                <span v-if="player.countryFlag || player.countryName" class="winner-player__country">
                  <bdi v-if="player.countryFlag" aria-hidden="true">{{ player.countryFlag }}</bdi>
                  {{ player.countryName }}
                </span>
              </span>
              <span v-if="match[`player_${index + 1}_score`] != null" class="winner-player__score"><bdi dir="ltr">{{ match[`player_${index + 1}_score`] }}</bdi></span>
              <span class="winner-player__check" aria-hidden="true"><svg class="org-icon"><use href="#org-check-circle" /></svg></span>
            </label>
            <span v-if="index === 0 && players.length > 1" class="winner-dialog__vs" aria-hidden="true">{{ t('organizer.matchWinner.versus') }}</span>
          </template>
        </div>
      </fieldset>

      <p v-if="winnerName" class="winner-dialog__confirmation" aria-live="polite">
        {{ t('organizer.matchWinner.confirmation', { player: winnerName, match: match.matchNumber }) }}
      </p>
      <p v-else class="winner-dialog__hint">{{ t('organizer.matchWinner.selectionHint') }}</p>
      <p v-if="error" class="winner-dialog__error" role="alert">{{ error }}</p>

      <footer class="winner-dialog__footer">
        <button class="org-button org-button--outline" type="button" :disabled="saving" @click="emit('close')">{{ t('organizer.common.cancel') }}</button>
        <button class="winner-dialog__confirm" type="button" :disabled="!selectedId || saving" @click="submit">
          <span v-if="saving" class="winner-dialog__spinner" aria-hidden="true"></span>
          {{ saving ? t('organizer.matchWinner.saving') : t('organizer.matchWinner.confirm') }}
        </button>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.winner-dialog-backdrop { position: fixed; z-index: 1200; inset: 0; display: grid; place-items: center; padding: 20px; background: rgb(23 12 14 / 58%); backdrop-filter: blur(3px); }
.winner-dialog { width: min(100%, 620px); max-height: min(90vh, 760px); overflow: auto; padding: 24px; border: 1px solid var(--border-subtle, #eadbcb); border-radius: 18px; background: var(--surface-1, #fffaf4); color: var(--text-primary, #302624); box-shadow: 0 24px 72px rgb(22 10 10 / 25%); }
.winner-dialog__header { display: flex; align-items: flex-start; gap: 13px; }
.winner-dialog__trophy { flex: 0 0 42px; width: 42px; height: 42px; display: grid; place-items: center; border-radius: 13px; background: var(--accent-subtle); color: var(--accent-text); }
.winner-dialog__trophy .org-icon { width: 20px; height: 20px; }
.winner-dialog__heading { min-width: 0; flex: 1; }
.winner-dialog__heading h2 { margin: 1px 0 4px; color: var(--text-primary, #302624); font-size: 21px; line-height: 1.25; }
.winner-dialog__heading p { margin: 0; color: var(--text-secondary, #756864); font-size: 13px; line-height: 1.5; }
.winner-dialog__close { width: 34px; height: 34px; border: 1px solid var(--border-subtle, #eadbcb); border-radius: 10px; background: transparent; color: var(--text-secondary, #756864); font-size: 23px; line-height: 1; cursor: pointer; }
.winner-dialog__close:hover { border-color: var(--accent-primary, var(--accent-primary)); color: var(--accent-primary, var(--accent-primary)); }
.winner-dialog__match-info { display: flex; flex-wrap: wrap; gap: 10px 22px; margin: 19px 0 20px; padding: 12px 14px; border: 1px solid var(--border-subtle, #eadbcb); border-radius: 12px; background: var(--surface-2, #f8f0e6); }
.winner-dialog__match-info span { display: grid; gap: 3px; }
.winner-dialog__match-info small { color: var(--text-secondary, #756864); font-size: 10px; }
.winner-dialog__match-info strong { color: var(--text-primary, #302624); font-size: 12px; }
.winner-dialog__selection { min-width: 0; margin: 0; padding: 0; border: 0; }
.winner-dialog__selection legend { margin-bottom: 10px; color: var(--text-primary, #302624); font-size: 13px; font-weight: 700; }
.winner-dialog__players { display: grid; grid-template-columns: minmax(0, 1fr) 34px minmax(0, 1fr); align-items: stretch; gap: 9px; }
.winner-dialog__players.is-bye { grid-template-columns: minmax(0, 1fr); }
.winner-player { position: relative; min-width: 0; min-height: 130px; display: flex; align-items: center; gap: 11px; padding: 16px 14px; border: 1px solid var(--border-subtle, #eadbcb); border-radius: 14px; background: var(--surface-1, #fffaf4); cursor: pointer; transition: border-color 150ms ease, background-color 150ms ease, box-shadow 150ms ease; }
.winner-player:hover { border-color: var(--accent-primary, var(--accent-primary)); box-shadow: 0 4px 16px rgb(79 25 34 / 9%); }
.winner-player.is-selected { border: 2px solid var(--accent-primary, var(--accent-primary)); padding: 15px 13px; background: var(--accent-primary-soft, #f8eceb); box-shadow: inset 0 0 0 1px rgb(123 30 43 / 5%); }
.winner-player input { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.winner-player:has(input:focus-visible) { outline: 3px solid var(--focus-ring, var(--accent-primary)); outline-offset: 3px; }
.winner-player__avatar { flex: 0 0 48px; width: 48px; height: 48px; display: grid; place-items: center; overflow: hidden; border-radius: 50%; background: var(--surface-2, #f2e7dc); color: var(--accent-primary, var(--accent-primary)); font-size: 18px; font-weight: 700; }
.winner-player__avatar img { width: 100%; height: 100%; object-fit: cover; }
.winner-player__identity { min-width: 0; flex: 1; display: grid; gap: 4px; }
.winner-player__identity > small { color: var(--text-secondary, #756864); font-size: 9px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.winner-player__identity > strong { overflow-wrap: anywhere; color: var(--text-primary, #302624); font-size: 13px; line-height: 1.3; }
.winner-player__country { display: flex; align-items: center; gap: 5px; color: var(--text-secondary, #756864); font-size: 11px; }
.winner-player__score { align-self: flex-start; padding: 4px 7px; border: 1px solid var(--border-subtle, #eadbcb); border-radius: 7px; color: var(--text-secondary, #756864); font-size: 12px; font-weight: 700; }
.winner-player__check { position: absolute; top: 9px; inset-inline-end: 9px; display: grid; place-items: center; color: var(--accent-primary, var(--accent-primary)); opacity: 0; transform: scale(.8); transition: opacity 150ms ease, transform 150ms ease; }
.winner-player__check .org-icon { width: 17px; height: 17px; }
.winner-player.is-selected .winner-player__check { opacity: 1; transform: scale(1); }
.winner-dialog__vs { align-self: center; justify-self: center; color: var(--text-secondary, #756864); font-size: 10px; font-weight: 800; letter-spacing: .08em; }
.winner-dialog__confirmation, .winner-dialog__hint { margin: 15px 0 0; color: var(--text-secondary, #756864); font-size: 12px; line-height: 1.5; }
.winner-dialog__confirmation { color: var(--text-primary, #302624); font-weight: 600; }
.winner-dialog__error { margin: 12px 0 0; padding: 10px 12px; border: 1px solid var(--status-danger-border, #e6b2ad); border-radius: 9px; background: var(--status-danger-soft, #fff0ed); color: var(--status-danger, #a33431); font-size: 12px; line-height: 1.45; }
.winner-dialog__footer { display: flex; justify-content: flex-end; gap: 9px; margin-top: 21px; padding-top: 16px; border-top: 1px solid var(--border-subtle, #eadbcb); }
.winner-dialog__confirm { min-height: 40px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 0 17px; border: 1px solid var(--accent-primary, var(--accent-primary)); border-radius: 9px; background: var(--accent-primary, var(--accent-primary)); color: #fff; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
.winner-dialog__confirm:hover:not(:disabled) { filter: brightness(1.08); }
.winner-dialog__confirm:disabled, .winner-dialog__close:disabled { cursor: not-allowed; opacity: .55; }
.winner-dialog__spinner { width: 14px; height: 14px; border: 2px solid rgb(255 255 255 / 45%); border-top-color: #fff; border-radius: 50%; animation: winner-spin .7s linear infinite; }
@keyframes winner-spin { to { transform: rotate(360deg); } }
@media (max-width: 560px) {
  .winner-dialog-backdrop { align-items: end; padding: 10px; }
  .winner-dialog { max-height: 92dvh; padding: 19px 16px; border-radius: 18px 18px 12px 12px; }
  .winner-dialog__players:not(.is-bye) { grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .winner-player { min-height: 92px; padding-block: 11px; }
  .winner-player.is-selected { padding-block: 10px; }
  .winner-dialog__vs { display: none; }
  .winner-dialog__match-info { gap: 10px 16px; }
}
@media (prefers-reduced-motion: reduce) { .winner-player, .winner-player__check { transition: none; } .winner-dialog__spinner { animation-duration: 1.5s; } }
</style>
