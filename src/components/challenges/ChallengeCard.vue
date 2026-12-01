<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useStore } from 'vuex';
import ChallengeDeleteDialog from './ChallengeDeleteDialog.vue';
import { useChallengeDeletion } from '../../composables/useChallengeDeletion.js';
import { canDeleteChallenge as canDeleteChallengeAccess } from '../../utils/challengeAccess.js';

const props = defineProps({ challenge: { type: Object, required: true } });
const { t, locale } = useI18n();
const store = useStore();
const p1 = computed(() => props.challenge.player_1 || {});
const p2 = computed(() => props.challenge.player_2 || {});
const status = computed(() => String(props.challenge.challenge_statuses || ''));
const canManage = computed(() => props.challenge.can_manage === true && status.value === 'in_progress');
const currentUserId = computed(() => store.getters['auth/currentUser']?.id ?? null);
const canDeleteAccess = computed(() => canDeleteChallengeAccess(props.challenge, currentUserId.value));
const actionCount = computed(() => 1 + Number(canManage.value) + Number(canDeleteAccess.value));
const deletion = useChallengeDeletion({
  challengeId: () => props.challenge.id,
  canDelete: canDeleteAccess,
});
const canDelete = deletion.allowed;
const deleteDialogOpen = deletion.dialogOpen;
const deleting = deletion.deleting;
const deleteError = deletion.error;
const statusLabel = computed(() => t(`challenges.${status.value === 'in_progress' ? 'inProgress' : status.value}`, status.value || t('common.status.unavailable')));
const winCondition = computed(() => props.challenge.win_condition_type === 'best_of'
  ? t('challenges.bestOf', { count: props.challenge.best_of ?? '—' })
  : props.challenge.win_condition_type === 'race_to'
    ? t('challenges.raceTo', { count: props.challenge.race_to ?? '—' })
    : t('common.status.unavailable'));
const winnerName = computed(() => props.challenge.winner?.full_name
  || ([p1.value, p2.value].find((player) => String(player.id) === String(props.challenge.winner_id))?.full_name)
  || '');

function playerInitials(player) {
  const words = String(player?.full_name || '').trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((word) => Array.from(word)[0]).join('').toLocaleUpperCase(locale.value) || '—';
}
function score(value) { return value == null ? '—' : Number(value); }
</script>

<template>
  <article class="challenge-card" :class="`is-${status}`">
    <div class="challenge-card__status"><i aria-hidden="true"></i><span>{{ statusLabel }}</span><span v-if="challenge.can_manage" class="challenge-card__owner">{{ t('challenges.myChallenges') }}</span></div>
    <div class="challenge-card__match">
      <div class="challenge-card__player">
        <span class="challenge-card__avatar"><img v-if="p1.image" :src="p1.image" :alt="''" loading="lazy" /><b v-else>{{ playerInitials(p1) }}</b></span>
        <span class="challenge-card__name">{{ p1.full_name || '—' }}</span>
        <small>{{ t('challenges.playerOne') }}</small>
      </div>
      <div class="challenge-card__score" aria-label="Challenge score">
        <strong>{{ score(challenge.player_1_score) }}</strong><span class="challenge-card__score-rail"><i></i></span><strong>{{ score(challenge.player_2_score) }}</strong><small>{{ t('challenges.unitWins') }}</small>
      </div>
      <div class="challenge-card__player challenge-card__player--two">
        <span class="challenge-card__avatar"><img v-if="p2.image" :src="p2.image" :alt="''" loading="lazy" /><b v-else>{{ playerInitials(p2) }}</b></span>
        <span class="challenge-card__name">{{ p2.full_name || '—' }}</span>
        <small>{{ t('challenges.playerTwo') }}</small>
      </div>
    </div>
    <div class="challenge-card__meta"><strong>{{ challenge.discipline || '—' }}</strong><span>{{ winCondition }}</span><span>{{ challenge.break_format === 'alternate_break' ? t('challenges.alternateBreak') : challenge.break_format === 'winner_break' ? t('challenges.winnerBreak') : '—' }}</span></div>
    <p v-if="status === 'completed' && winnerName" class="challenge-card__winner">{{ t('challenges.winner') }} <strong>{{ winnerName }}</strong></p>
    <div class="challenge-card__actions" :class="`challenge-card__actions--${actionCount}`">
      <router-link class="challenge-card__action" :to="{ name: 'challenge-details', params: { id: challenge.id } }">{{ t('challenges.viewDetails') }}<svg aria-hidden="true"><use href="#i-arrow" /></svg></router-link>
      <router-link v-if="canManage" class="challenge-card__action challenge-card__action--manage" :to="{ name: 'challenge-manage', params: { id: challenge.id } }">{{ t('challenges.manage') }}<svg aria-hidden="true"><use href="#i-arrow" /></svg></router-link>
      <button v-if="canDelete" class="challenge-card__action challenge-card__action--delete" type="button" :disabled="deleting" @click.stop="deletion.open">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" /></svg>{{ t('challenges.deleteChallenge') }}
      </button>
    </div>
    <ChallengeDeleteDialog :open="deleteDialogOpen" :loading="deleting" :error="deleteError" @close="deletion.close" @confirm="deletion.confirm" />
  </article>
</template>

<style scoped>
.challenge-card { position: relative; display: grid; gap: 0; overflow: hidden; border: 1px solid var(--border-subtle); border-radius: 13px; color: var(--text-primary); background: var(--surface-1); box-shadow: var(--shadow-sm, 0 5px 18px rgba(31,24,20,.05)); transition: border-color 150ms ease, transform 150ms ease, box-shadow 150ms ease; }
.challenge-card:hover { transform: translateY(-2px); border-color: color-mix(in srgb, var(--color-accent) 38%, var(--border-subtle)); box-shadow: var(--shadow-md, 0 12px 28px rgba(31,24,20,.1)); }
.challenge-card__status { display: flex; min-height: 38px; align-items: center; gap: 8px; border-bottom: 1px solid var(--border-subtle); padding: 0 15px; color: var(--text-secondary); font-size: 10px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
.challenge-card__status > i { width: 7px; height: 7px; border-radius: 50%; background: var(--text-muted); }
.is-in_progress .challenge-card__status { color: var(--color-accent); }
.is-in_progress .challenge-card__status > i { background: var(--color-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-accent) 15%, transparent); }
.is-completed .challenge-card__status > i { background: var(--success, #358866); }
.is-cancelled .challenge-card__status > i { background: var(--text-muted); }
.challenge-card__owner { margin-inline-start: auto; border-radius: 999px; padding: 3px 8px; color: var(--color-accent); background: color-mix(in srgb, var(--color-accent) 9%, var(--surface-1)); letter-spacing: 0; text-transform: none; }
.challenge-card__match { display: grid; grid-template-columns: minmax(0,1fr) minmax(100px,.72fr) minmax(0,1fr); align-items: center; gap: 9px; min-height: 150px; padding: 17px 14px 13px; }
.challenge-card__player { display: grid; justify-items: center; gap: 5px; min-width: 0; text-align: center; }
.challenge-card__avatar { display: grid; width: 48px; height: 48px; place-items: center; overflow: hidden; border: 1px solid var(--border-subtle); border-radius: 50%; color: var(--color-accent); background: var(--surface-2); font-size: 11px; font-weight: 800; }
.challenge-card__avatar img { display: block; width: 100%; height: 100%; min-width: 0; min-height: 0; object-fit: cover; object-position: center; }
.challenge-card__name { max-width: 100%; overflow: hidden; font-size: 12px; font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }
.challenge-card__player small { color: var(--text-muted); font-size: 9px; }
.challenge-card__score { display: grid; grid-template-columns: 1fr 12px 1fr; align-items: center; gap: 8px; direction: ltr; text-align: center; }
.challenge-card__score strong { font-variant-numeric: tabular-nums; font-size: clamp(30px, 3vw, 40px); font-weight: 820; letter-spacing: -.06em; line-height: 1; }
.challenge-card__score small { grid-column: 1 / -1; color: var(--text-muted); font-size: 9px; font-weight: 700; letter-spacing: .04em; }
.challenge-card__score-rail { position: relative; display: grid; height: 46px; place-items: center; }
.challenge-card__score-rail::before { position: absolute; top: 2px; bottom: 2px; width: 1px; background: var(--border-strong); content: ''; }
.challenge-card__score-rail i { z-index: 1; width: 5px; height: 5px; border-radius: 50%; background: var(--color-accent); box-shadow: 0 0 0 4px var(--surface-1); }
.challenge-card__meta { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 5px 12px; min-height: 38px; border-top: 1px solid var(--border-subtle); padding: 7px 12px; color: var(--text-secondary); font-size: 10px; }
.challenge-card__meta strong { color: var(--text-primary); }
.challenge-card__meta span + span::before { margin-inline-end: 11px; color: var(--text-muted); content: '·'; }
.challenge-card__winner { display: flex; justify-content: center; gap: 5px; margin: 0; padding: 0 10px 9px; color: var(--text-muted); font-size: 10px; }
.challenge-card__winner strong { color: var(--text-primary); }
.challenge-card__actions { display: grid; grid-template-columns: minmax(0, 1fr); border-top: 1px solid var(--border-subtle); }
.challenge-card__actions--2, .challenge-card__actions--3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.challenge-card__action { display: flex; min-height: 42px; align-items: center; justify-content: center; gap: 7px; color: var(--color-accent); font-size: 11px; font-weight: 750; text-decoration: none; transition: background 120ms ease; }
.challenge-card__action + .challenge-card__action { border-inline-start: 1px solid var(--border-subtle); }
.challenge-card__action:hover { background: color-mix(in srgb, var(--color-accent) 7%, var(--surface-1)); }
.challenge-card__action--delete { border: 0; border-inline-start: 1px solid var(--border-subtle); padding: 0; color: var(--danger, #b83a4b); background: transparent; font: inherit; font-size: 11px; font-weight: 750; cursor: pointer; }
.challenge-card__action--delete:hover:not(:disabled) { background: color-mix(in srgb, var(--danger, #b83a4b) 7%, var(--surface-1)); }
.challenge-card__action--delete:disabled { opacity: .55; cursor: not-allowed; }
.challenge-card__actions--3 .challenge-card__action--delete { grid-column: 1 / -1; border-top: 1px solid var(--border-subtle); border-inline-start: 0; }
.challenge-card__action:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: -3px; }
.challenge-card__action svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.8; }
.challenge-card__action--delete svg { fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
</style>
