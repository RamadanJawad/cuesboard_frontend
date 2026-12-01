<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  match: { type: Object, required: true },
  score: { type: Object, default: () => ({ player_1_score: '', player_2_score: '' }) },
  loading: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
  error: { type: String, default: '' },
});
const emit = defineEmits(['close', 'submit']);
const { t, locale } = useI18n();
const playerOneScore = ref('');
const playerTwoScore = ref('');
const formError = ref('');

const playerOne = computed(() => props.match.player1 || props.match.players?.[0] || {});
const playerTwo = computed(() => props.match.player2 || props.match.players?.[1] || {});
const playerOneName = computed(() => playerOne.value.name || playerOne.value.full_name || t('organizer.common.player'));
const playerTwoName = computed(() => playerTwo.value.name || playerTwo.value.full_name || t('organizer.common.player'));
const completedWinnerHint = computed(() => {
  const status = String(props.match.apiStatus || props.match.status || '').toLowerCase();
  const winnerId = props.match.winnerId ?? props.match.winner_id;
  if (status !== 'completed' || winnerId == null) return '';
  if (String(winnerId) === String(playerOne.value.id)) return t('organizer.matchScoring.preserveCompletedWinner', { player: playerOneName.value });
  if (String(winnerId) === String(playerTwo.value.id)) return t('organizer.matchScoring.preserveCompletedWinner', { player: playerTwoName.value });
  return '';
});

watch(() => props.score, (score) => {
  playerOneScore.value = score?.player_1_score == null ? '' : String(score.player_1_score);
  playerTwoScore.value = score?.player_2_score == null ? '' : String(score.player_2_score);
  formError.value = '';
}, { immediate: true, deep: true });
watch([playerOneScore, playerTwoScore], () => { formError.value = ''; });

function submit() {
  if (props.loading || props.saving) return;
  const first = Number(playerOneScore.value);
  const second = Number(playerTwoScore.value);
  if (playerOneScore.value === '' || playerTwoScore.value === ''
    || !Number.isSafeInteger(first) || first < 0
    || !Number.isSafeInteger(second) || second < 0) {
    formError.value = t('organizer.matchScoring.invalidMatchScore');
    return;
  }
  if (first === second) {
    formError.value = t('organizer.matchScoring.tiedMatchScore');
    return;
  }
  formError.value = '';
  emit('submit', { player_1_score: first, player_2_score: second });
}
</script>

<template>
  <Teleport to="body">
    <div class="org-modal-backdrop" @click.self="!saving && emit('close')">
      <section class="org-modal set-match-score-modal" role="dialog" aria-modal="true" aria-labelledby="match-score-title" :dir="locale === 'ar' ? 'rtl' : 'ltr'">
        <header>
          <div>
            <h2 id="match-score-title">{{ t('organizer.matchScoring.setMatchScore') }}</h2>
            <p>{{ t('organizer.matchScoring.matchScoreDescription') }}</p>
          </div>
          <button class="org-icon-button" type="button" :aria-label="t('common.actions.close')" :disabled="saving" @click="emit('close')">×</button>
        </header>

        <div class="set-match-score-summary">
          <span>{{ t('organizer.pages.tournament.match') }} <bdi dir="ltr">{{ match.matchNumber || match.match_number || '—' }}</bdi></span>
          <strong>{{ playerOneName }} <i>{{ t('organizer.common.vs') }}</i> {{ playerTwoName }}</strong>
          <small v-if="completedWinnerHint">{{ completedWinnerHint }}</small>
        </div>

        <p v-if="loading" class="org-empty" role="status">{{ t('organizer.matchScoring.loadingMatchScore') }}</p>
        <p v-else-if="error" class="org-error" role="alert">{{ error }}</p>
        <form v-else class="org-form-grid" @submit.prevent="submit">
          <label class="org-field">
            <span>{{ t('organizer.matchScoring.playerScore', { player: playerOneName }) }}</span>
            <input v-model="playerOneScore" type="number" min="0" step="1" inputmode="numeric" required>
          </label>
          <label class="org-field">
            <span>{{ t('organizer.matchScoring.playerScore', { player: playerTwoName }) }}</span>
            <input v-model="playerTwoScore" type="number" min="0" step="1" inputmode="numeric" required>
          </label>
          <p v-if="formError" class="org-error" role="alert">{{ formError }}</p>
          <footer>
            <button class="org-button org-button--quiet" type="button" :disabled="saving" @click="emit('close')">{{ t('organizer.common.cancel') }}</button>
            <button class="org-button org-button--gold" type="submit" :disabled="saving">{{ saving ? t('organizer.matchScoring.savingMatchScore') : t('organizer.matchScoring.saveMatchScore') }}</button>
          </footer>
        </form>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.set-match-score-modal { width: min(560px, calc(100vw - 28px)); }
.set-match-score-modal > header { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; }
.set-match-score-modal > header h2 { margin: 0; }
.set-match-score-modal > header p { margin: 7px 0 0; color: var(--text-secondary); font-size: 13px; }
.set-match-score-summary { display: grid; gap: 6px; margin: 20px 0; border: 1px solid var(--border-subtle); border-radius: 10px; padding: 14px; background: var(--surface-2); }
.set-match-score-summary > span, .set-match-score-summary > small { color: var(--text-secondary); font-size: 12px; }
.set-match-score-summary strong { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.set-match-score-summary i { color: var(--text-muted); font-size: 11px; font-style: normal; }
.set-match-score-modal form { margin-top: 0; }
.set-match-score-modal form footer { display: flex; justify-content: flex-end; gap: 8px; grid-column: 1 / -1; margin-top: 4px; }
.set-match-score-modal .org-error { grid-column: 1 / -1; margin: 0; color: var(--status-danger, #d85d68); }
</style>
