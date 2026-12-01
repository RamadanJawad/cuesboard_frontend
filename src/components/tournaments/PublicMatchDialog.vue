<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import PublicIcon from './PublicIcon.vue';
import PublicFacts from './PublicFacts.vue';
import TournamentMatchResult from './TournamentMatchResult.vue';
import { matchWinner } from '../../utils/tournamentPublic.js';
const props = defineProps({ match: { type: Object, required: true }, roundLabel: String, sideLabel: String, dateLabel: String, statusLabel: String });
const emit = defineEmits(['close']);
const { t } = useI18n();
const panel = ref(null);
const failedImages = ref(new Set());
const winner = computed(() => matchWinner(props.match));
function playerInitials(player) {
  return (player?.name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toLocaleUpperCase();
}
function hasPlayerImage(player) {
  return Boolean(player?.image) && !failedImages.value.has(player.image);
}
function markImageFailed(player) {
  if (!player?.image) return;
  failedImages.value = new Set(failedImages.value).add(player.image);
}
const rows = computed(() => [
  { label: t('common.labels.status'), value: props.statusLabel, icon: 'org-check-circle' },
  { label: t('common.labels.round'), value: props.roundLabel, icon: 'org-bracket' },
  { label: t('tournaments.details.tabs.bracket'), value: props.sideLabel, icon: 'org-trophy' },
  { label: t('common.labels.date'), value: props.dateLabel, icon: 'org-calendar' },
  { label: t('common.labels.venue'), value: props.match.venueName, icon: 'org-pin' },
  { label: t('common.labels.table'), value: props.match.tableNumber, icon: 'org-table' },
  { label: t('tournamentPublic.winnerShort'), value: winner.value?.name, icon: 'org-trophy' },
].filter((row) => row.value != null && row.value !== ''));
let previousFocus;
let previousOverflow;
function keydown(event) {
  if (event.key === 'Escape') { event.preventDefault(); emit('close'); return; }
  if (event.key !== 'Tab' || !panel.value) return;
  const elements = [...panel.value.querySelectorAll('button, a[href]')];
  const first = elements[0];
  const last = elements.at(-1);
  if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.value)) { event.preventDefault(); last?.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
}
onMounted(async () => {
  previousFocus = document.activeElement;
  previousOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', keydown);
  await nextTick();
  panel.value?.focus();
});
onBeforeUnmount(() => {
  document.body.style.overflow = previousOverflow;
  document.removeEventListener('keydown', keydown);
  nextTick(() => previousFocus?.isConnected && previousFocus.focus());
});
</script>
<template>
  <Teleport to="body">
    <div class="tp-public tp-dialog-backdrop" @click.self="$emit('close')">
      <section ref="panel" class="tp-card tp-match-dialog" role="dialog" aria-modal="true" aria-labelledby="tp-match-dialog-title" tabindex="-1">
        <header class="tp-dialog-heading">
          <div><h2 id="tp-match-dialog-title">{{ $t('tournamentPublic.matchNumber', { number: match.matchNumber }) }}</h2><p>{{ $t('tournamentDesign.publicMatchDetails') }}</p></div>
          <button class="tp-button" :aria-label="$t('common.actions.close')" @click="$emit('close')"><PublicIcon name="org-x-circle" /></button>
        </header>
        <div class="tp-dialog-scoreboard">
          <div class="tp-dialog-player">
            <span class="tp-dialog-player__avatar" aria-hidden="true">
              <img v-if="hasPlayerImage(match.player1)" :src="match.player1.image" alt="" @error="markImageFailed(match.player1)">
              <template v-else>{{ playerInitials(match.player1) }}<PublicIcon v-if="!playerInitials(match.player1)" name="org-users" /></template>
            </span>
            <strong :class="{ 'is-success': winner?.id === match.player1?.id }"><bdi dir="auto">{{ match.player1?.name || $t('tournamentPublic.playerTbd') }}</bdi></strong>
          </div>
          <TournamentMatchResult :match="match" />
          <div class="tp-dialog-player is-reversed">
            <span class="tp-dialog-player__avatar" aria-hidden="true">
              <img v-if="hasPlayerImage(match.player2)" :src="match.player2.image" alt="" @error="markImageFailed(match.player2)">
              <template v-else>{{ playerInitials(match.player2) }}<PublicIcon v-if="!playerInitials(match.player2)" name="org-users" /></template>
            </span>
            <strong :class="{ 'is-success': winner?.id === match.player2?.id }"><bdi dir="auto">{{ match.player2?.name || $t('tournamentPublic.playerTbd') }}</bdi></strong>
          </div>
        </div>
        <PublicFacts :rows="rows" />
      </section>
    </div>
  </Teleport>
</template>
