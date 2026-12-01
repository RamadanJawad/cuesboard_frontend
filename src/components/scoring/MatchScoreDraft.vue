<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { canRemoveScoreWin } from '../../utils/organizerScoreActions.js';

const props = defineProps({
  matchContext: { type: String, default: "" },
  gameContext: { type: String, default: "" },
  players: { type: Array, default: () => [] },
  scores: { type: Array, default: () => [null, null] },
  confirmedScores: { type: Array, default: () => [null, null] },
  scoreRevision: { type: Number, default: null },
  unitType: { type: String, default: '' },
  winningTarget: { type: Number, default: null },
  maximumUnits: { type: Number, default: null },
  canAdjust: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  completed: { type: Boolean, default: false },
  error: { type: String, default: '' },
  pendingCount: { type: Number, default: 0 },
  canRetryQueue: { type: Boolean, default: false },
  canDiscardQueue: { type: Boolean, default: false },
});
const emit = defineEmits(['score-adjust', 'retry-queue', 'discard-queue']);
const { locale } = useI18n();
const isArabic = computed(() => String(locale.value || '').toLowerCase().startsWith('ar'));
const tr = (en, ar) => isArabic.value ? ar : en;

const selectedPlayerId = ref('');
const playerIds = computed(() => props.players.map((player) => String(player?.id ?? '')));
const unitWord = computed(() => props.unitType === 'frame' ? tr('Frame', 'إطار') : tr('Rack', 'شوط'));
const unitWordLower = computed(() => props.unitType === 'frame' ? tr('frame', 'إطار') : tr('rack', 'شوط'));
const selectedIndex = computed(() => playerIds.value.findIndex((id) => id === selectedPlayerId.value));
const selectedPlayer = computed(() => selectedIndex.value < 0 ? null : props.players[selectedIndex.value]);
const selectedScore = computed(() => selectedIndex.value < 0 ? null : props.scores[selectedIndex.value]);
const unitCount = computed(() => props.scores.every((score) => score !== null && score !== undefined)
  ? Number(props.scores[0]) + Number(props.scores[1])
  : null);
const controlsReady = computed(() => props.canAdjust
  && !props.completed
  && selectedPlayer.value
  && props.scoreRevision !== null
  && props.scoreRevision !== undefined
  && selectedScore.value !== null
  && selectedScore.value !== undefined);
const plusDisabled = computed(() => !controlsReady.value
  || (Number.isFinite(Number(props.winningTarget)) && Number(props.winningTarget) > 0 && Number(selectedScore.value) >= Number(props.winningTarget))
  || (Number.isFinite(Number(props.maximumUnits)) && Number(props.maximumUnits) > 0 && unitCount.value !== null && unitCount.value >= Number(props.maximumUnits)));
const minusDisabled = computed(() => !controlsReady.value || !canRemoveScoreWin(selectedScore.value));

watch(playerIds, (ids) => {
  if (!ids.includes(selectedPlayerId.value)) selectedPlayerId.value = '';
}, { immediate: true });

function selectPlayer(player) {
  selectedPlayerId.value = String(player?.id ?? '');
}

function adjust(action) {
  if (action === 'plus' && plusDisabled.value) return;
  if (action === 'minus' && minusDisabled.value) return;
  emit('score-adjust', Number(selectedPlayerId.value), action);
}

function committedScore(index) {
  const value = props.confirmedScores[index];
  return value === null || value === undefined ? '—' : value;
}

function scoreValue(index) {
  const value = props.scores[index];
  return value === null || value === undefined ? '—' : value;
}
</script>

<template>
  <section class="score-draft" :dir="isArabic ? 'rtl' : 'ltr'" :aria-label="tr('Match scoring board', 'لوحة تسجيل المباراة')">
    <div class="score-draft__players" :class="{ 'has-selection': selectedPlayerId }">
      <div class="score-draft__match-context"><span>{{ gameContext || unitWord }}</span><strong v-if="matchContext">{{ matchContext }}</strong><span v-if="winningTarget">{{ tr("First to", "الأول إلى") }} {{ winningTarget }}</span></div>
      <button
        v-for="(player, index) in players"
        :key="player.id"
        type="button"
        class="score-draft__player"
        :class="{ 'is-selected': selectedPlayerId === String(player.id), 'has-draft': Number(props.scores[index]) !== Number(props.confirmedScores[index]) }"
        :aria-pressed="selectedPlayerId === String(player.id)"
        :aria-label="tr('Select {name} for score adjustment', 'اختيار {name} لتعديل النتيجة').replace('{name}', player.name)"
        @click="selectPlayer(player)"
      >
        <span class="score-draft__player-head">
          <span class="score-draft__portrait">
            <img v-if="player.image" :src="player.image" :alt="player.name">
            <span v-else>{{ player.name?.slice(0, 1) || '—' }}</span>
          </span>
          <span class="score-draft__player-name">{{ player.name }}</span>
          <span v-if="selectedPlayerId === String(player.id)" class="score-draft__check" aria-hidden="true">
            <svg viewBox="0 0 20 20"><path d="m4 10 4 4 8-8" /></svg>
          </span>
        </span>
        <strong class="score-draft__score" :aria-label="tr('Match score {score}', 'نتيجة المباراة {score}').replace('{score}', String(scoreValue(index)))">
          {{ scoreValue(index) }}
        </strong>
        <span class="score-draft__score-caption">
          <template v-if="Number(props.scores[index]) !== Number(props.confirmedScores[index])">
            {{ tr('Confirmed', 'المعتمد') }} <b>{{ committedScore(index) }}</b>
          </template>
          <template v-else>{{ tr('Match score', 'نتيجة المباراة') }}</template>
        </span>
      </button>
    </div>

    <div class="score-draft__interaction">
    <div class="score-draft__control-wrap">
      <p class="score-draft__adjusting" aria-live="polite">
        {{ selectedPlayer ? tr('Adjusting {name}', 'تعديل نتيجة {name}').replace('{name}', selectedPlayer.name) : tr('Select a player to adjust the score', 'اختر لاعبًا لتعديل النتيجة') }}
      </p>
      <div class="score-draft__controls" role="group" :aria-label="tr('Adjust score by one {unit}', 'تعديل النتيجة بمقدار {unit} واحد').replace('{unit}', unitWordLower)">
        <button
          type="button"
          class="score-draft__adjust score-draft__adjust--minus"
          :disabled="minusDisabled"
          :aria-label="tr('Subtract one {unit}', 'خصم {unit} واحد').replace('{unit}', unitWordLower)"
          @click="adjust('minus')"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h14" /></svg>
          <span class="sr-only">{{ tr('Minus', 'ناقص') }}</span>
        </button>
        <span class="score-draft__unit">
          <span>{{ unitWord }}</span>
          <b>{{ selectedScore === null || selectedScore === undefined ? '—' : selectedScore }}</b>
        </span>
        <button
          type="button"
          class="score-draft__adjust score-draft__adjust--plus"
          :disabled="plusDisabled"
          :aria-label="tr('Add one {unit}', 'إضافة {unit} واحد').replace('{unit}', unitWordLower)"
          @click="adjust('plus')"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
          <span class="sr-only">{{ tr('Plus', 'زائد') }}</span>
        </button>
      </div>
    </div>

    <div class="score-draft__submit-area">
      <p v-if="busy" class="score-draft__message" role="status" aria-live="polite">{{ tr(`Saving score${pendingCount > 1 ? ` · ${pendingCount}` : ''}…`, `جارٍ حفظ النتيجة${pendingCount > 1 ? ` · ${pendingCount}` : ''}…`) }}</p>
      <p v-else-if="completed" class="score-draft__message" role="status">{{ tr('Final result · scoring is read-only.', 'النتيجة النهائية · التسجيل للقراءة فقط.') }}</p>
      <p v-if="error" class="score-draft__message score-draft__message--error" role="alert">{{ error }}</p>
      <div v-if="error && (canRetryQueue || canDiscardQueue)" class="score-draft__queue-actions">
        <button v-if="canRetryQueue" type="button" class="score-draft__reload" :disabled="busy" @click="emit('retry-queue')">{{ tr('Retry scoring', 'إعادة محاولة التسجيل') }}</button>
        <button v-if="canDiscardQueue" type="button" class="score-draft__reload" :disabled="busy" @click="emit('discard-queue')">{{ tr('Discard blocked actions', 'إزالة التعديلات المتوقفة') }}</button>
      </div>
    </div>
    </div>
  </section>
</template>

<style scoped>
.score-draft {
  width: min(100%, 1080px);
  margin-inline: auto;
  color: var(--text-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.score-draft__players { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; }
.score-draft__player {
  position:relative; display:grid; min-width:0; min-height:226px; align-content:space-between; gap:16px;
  border:1px solid var(--border-subtle); border-radius:16px; padding:20px 22px 18px;
  color:var(--text-primary); background:linear-gradient(145deg,color-mix(in srgb,var(--ambient-brand,transparent) 48%,transparent),transparent 65%),var(--surface-glass,var(--surface-1));
  text-align:start; cursor:pointer; transition:border-color .16s ease,background-color .16s ease,transform .16s ease;
}
.score-draft__player:hover { border-color:var(--border-strong); transform:translateY(-1px); }
.score-draft__player:focus-visible,.score-draft__adjust:focus-visible,.score-draft__submit:focus-visible,.score-draft__reload:focus-visible { outline:3px solid var(--focus-ring); outline-offset:3px; }
.score-draft__player.is-selected {
  border:2px solid var(--accent-primary); padding:19px 21px 17px;
  background:linear-gradient(145deg,var(--accent-subtle),transparent 74%),var(--surface-glass,var(--surface-1));
  box-shadow:0 0 0 1px var(--accent-border),var(--shadow-md);
}
.score-draft__player-head { display:flex; align-items:center; gap:14px; min-width:0; }
.score-draft__portrait { display:grid; width:56px; height:56px; flex:none; place-items:center; overflow:hidden; border:1px solid var(--border-strong); border-radius:50%; color:var(--text-primary); background:var(--surface-2); font-size:18px; font-weight:750; }
.score-draft__portrait img { width:100%; height:100%; object-fit:cover; }
.score-draft__player-name { min-width:0; overflow-wrap:anywhere; color:var(--text-primary); font-family:Inter,ui-sans-serif,system-ui,sans-serif; font-size:clamp(16px,2vw,20px); font-weight:750; line-height:1.25; unicode-bidi:plaintext; }
.score-draft__check { display:grid; width:25px; height:25px; flex:none; place-items:center; margin-inline-start:auto; border-radius:50%; color:var(--text-on-accent,var(--on-accent)); background:var(--accent-primary); }
.score-draft__check svg { width:16px; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
.score-draft__score { display:block; color:var(--text-primary); font-size:clamp(58px,8vw,92px); font-weight:700; font-variant-numeric:tabular-nums; letter-spacing:-.075em; line-height:.92; text-align:center; }
.score-draft__score-caption { display:flex; min-height:20px; align-items:center; justify-content:center; gap:6px; color:var(--text-muted); font-family:Inter,ui-sans-serif,system-ui,sans-serif; font-size:12px; }
.score-draft__score-caption b { color:var(--text-secondary); font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-variant-numeric:tabular-nums; }
.score-draft__control-wrap { display:grid; justify-items:center; margin:20px 0 22px; }
.score-draft__adjusting { min-height:20px; margin:0 0 12px; color:var(--text-secondary); font-family:Inter,ui-sans-serif,system-ui,sans-serif; font-size:13px; font-weight:650; text-align:center; }
.score-draft__controls { display:grid; width:min(100%,440px); grid-template-columns:1fr auto 1fr; align-items:center; gap:18px; }
.score-draft__adjust {
  display:grid; width:76px; height:68px; place-items:center; justify-self:center;
  border:1px solid var(--border-strong); border-radius:12px; color:var(--text-primary); background:var(--surface-1);
  cursor:pointer; transition:background-color .14s ease,border-color .14s ease,transform .14s ease;
  touch-action:manipulation;
}
.score-draft__adjust:hover:not(:disabled) { border-color:var(--accent-primary); background:var(--surface-2); }
.score-draft__adjust:active:not(:disabled) { transform:scale(.97); }
.score-draft__adjust:disabled { cursor:not-allowed; opacity:.42; }
.score-draft__adjust svg { width:26px; height:26px; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; }
.score-draft__unit { display:grid; min-width:108px; justify-items:center; gap:5px; text-align:center; }
.score-draft__unit span { color:var(--text-muted); font-size:11px; letter-spacing:.12em; text-transform:uppercase; }
.score-draft__unit b { color:var(--accent-primary); font-size:21px; font-variant-numeric:tabular-nums; }
.score-draft__submit-area { display:grid; justify-items:center; gap:10px; border-top:1px solid var(--border-subtle); padding-top:18px; }
.score-draft__queue-actions { display:flex; width:min(100%,620px); flex-wrap:wrap; justify-content:center; gap:8px; }
.score-draft__draft-summary { display:grid; min-height:42px; align-content:center; justify-items:center; gap:4px; color:var(--text-muted); font-family:Inter,ui-sans-serif,system-ui,sans-serif; font-size:12px; text-align:center; }
.score-draft__draft-summary.is-pending { color:var(--text-primary); }
.score-draft__draft-summary strong { color:var(--accent-primary); font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:13px; font-weight:700; font-variant-numeric:tabular-nums; }
.score-draft__draft-summary span { color:var(--text-muted); font-size:11px; }
.score-draft__message { width:min(100%,600px); margin:0; border:1px solid var(--warning-border,var(--border-subtle)); border-radius:9px; padding:10px 12px; color:var(--warning,var(--text-secondary)); background:var(--warning-soft,var(--surface-1)); font-family:Inter,ui-sans-serif,system-ui,sans-serif; font-size:12px; line-height:1.5; text-align:center; }
.score-draft__message--error { border-color:var(--danger-border,var(--border-subtle)); color:var(--danger,var(--text-secondary)); background:var(--danger-soft,var(--surface-1)); }
.score-draft__reload,.score-draft__submit { width:min(100%,420px); min-height:54px; border:1px solid transparent; border-radius:10px; padding:0 20px; font:650 15px/1.2 Inter,ui-sans-serif,system-ui,sans-serif; cursor:pointer; touch-action:manipulation; }
.score-draft__reload { border-color:var(--border-strong); color:var(--text-primary); background:var(--surface-2); }
.score-draft__reload:disabled { cursor:wait; opacity:.6; }
.score-draft__submit { color:var(--text-on-accent,var(--on-accent)); background:var(--accent-primary); box-shadow:var(--shadow-sm); }
.score-draft__submit:hover:not(:disabled) { background:var(--accent-hover); }
.score-draft__submit:disabled { cursor:not-allowed; opacity:.48; box-shadow:none; }
.sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0; }
@media(max-width:600px) {
  .score-draft__players { gap:10px; }
  .score-draft__player { min-height:184px; gap:14px; padding:14px 10px 13px; }
  .score-draft__player.is-selected { padding:13px 9px 12px; }
  .score-draft__player-head { gap:8px; }
  .score-draft__portrait { width:40px; height:40px; font-size:15px; }
  .score-draft__player-name { font-size:14px; }
  .score-draft__check { width:21px; height:21px; }
  .score-draft__score { font-size:clamp(48px,15vw,70px); }
  .score-draft__score-caption { font-size:10px; }
  .score-draft__controls { gap:8px; }
  .score-draft__adjust { width:68px; height:62px; }
  .score-draft__unit { min-width:88px; }
  .score-draft__adjusting { font-size:12px; }
  .score-draft__submit-area { padding-top:14px; }
  .score-draft__submit { min-height:58px; }
}
@media(max-width:360px) {
  .score-draft__player { min-height:172px; padding-inline:8px; }
  .score-draft__portrait { width:34px; height:34px; }
  .score-draft__player-head { gap:6px; }
}
@media(prefers-reduced-motion:reduce) {
  .score-draft__player,.score-draft__adjust { transition:none; }
}

/* Shared broadcast board: identity, score, then one coherent scoring desk. */
.score-draft { width:100%; font-family:Inter,ui-sans-serif,system-ui,sans-serif; }
.score-draft__players { gap:clamp(12px,2vw,24px); }
.score-draft__player { min-height:260px; padding:26px 28px 22px; gap:22px; border-radius:20px; background:var(--surface-1); box-shadow:inset 0 1px 0 var(--surface-toplight); }
.score-draft__player.is-selected { padding:25px 27px 21px; box-shadow:inset 0 3px 0 var(--accent-primary); background:linear-gradient(165deg,var(--accent-subtle),transparent 65%),var(--surface-1); }
.score-draft__player-head { gap:12px; }
.score-draft__portrait { width:48px; height:48px; }
.score-draft__player-name { font-size:clamp(16px,1.6vw,22px); font-weight:650; }
.score-draft__score { font-family:Inter,ui-sans-serif,system-ui,sans-serif; font-size:clamp(64px,7vw,104px); font-weight:650; letter-spacing:-.065em; }
.score-draft__score-caption { font-size:12px; min-height:22px; }
.score-draft__player.has-draft .score-draft__score { color:var(--scoring-text, #D4779B); }
.score-draft__interaction { margin-top:18px; border:1px solid var(--border-subtle); border-radius:20px; background:var(--surface-glass,var(--surface-1)); padding:24px; }
.score-draft__control-wrap { margin:0; }
.score-draft__adjusting { margin-bottom:16px; font-size:14px; }
.score-draft__controls { width:min(100%,340px); grid-template-columns:76px minmax(70px,1fr) 76px; gap:20px; }
.score-draft__adjust { width:76px; height:60px; border-color:var(--control-border,var(--border-strong)); background:var(--surface-2); }
.score-draft__unit { min-width:0; gap:4px; }
.score-draft__unit span { letter-spacing:.04em; font-family:Inter,ui-sans-serif,system-ui,sans-serif; }
.score-draft__unit b { font-family:Inter,ui-sans-serif,system-ui,sans-serif; font-size:24px; }
.score-draft__submit-area { margin-top:20px; padding-top:18px; gap:12px; }
.score-draft__draft-summary { min-height:22px; }
.score-draft__draft-summary strong { font:650 14px/1.5 Inter,ui-sans-serif,system-ui,sans-serif; }
.score-draft__submit { width:min(100%,340px); min-height:48px; box-shadow:none; }
.score-draft__submit:disabled { color:var(--text-disabled); background:var(--surface-2); border-color:var(--border-subtle); opacity:1; }
@media(max-width:600px) {
 .score-draft__players { gap:10px; }
 .score-draft__player { min-height:204px; padding:16px 12px; gap:18px; border-radius:15px; }
 .score-draft__player.is-selected { padding:15px 11px; }
 .score-draft__player-head { flex-wrap:wrap; gap:8px; }
 .score-draft__portrait { width:34px; height:34px; }
 .score-draft__player-name { font-size:14px; flex:1; }
 .score-draft__check { position:absolute; inset-block-start:10px; inset-inline-end:10px; width:17px; height:17px; }
 .score-draft__player.is-selected .score-draft__player-head { padding-inline-end:12px; }
 .score-draft__score { font-size:64px; }
 .score-draft__score-caption { font-size:10px; flex-wrap:wrap; }
 .score-draft__interaction { padding:18px 14px; margin-top:12px; border-radius:15px; }
 .score-draft__controls { grid-template-columns:64px minmax(60px,1fr) 64px; gap:14px; max-width:290px; }
 .score-draft__adjust { width:64px; height:56px; }
 .score-draft__submit { width:100%; min-height:48px; }
}


/* One continuous arena: opposing players, central context, integrated dock. */
.score-draft { --arena-bg:var(--surface-1); --arena-text:var(--text-primary); --arena-muted:var(--text-secondary); --arena-accent:var(--accent-primary); color:var(--arena-text); border:1px solid var(--border-subtle); border-radius:24px; overflow:hidden; background:radial-gradient(ellipse at 50% 0%,var(--surface-highlight),transparent 65%),var(--arena-bg); }
.score-draft__players { position:relative; grid-template-columns:minmax(0,1fr) minmax(150px,.55fr) minmax(0,1fr); gap:0; align-items:stretch; min-height:340px; }
.score-draft__match-context { grid-column:2; grid-row:1; display:flex; flex-direction:column; justify-content:center; align-items:center; gap:14px; padding:24px 12px; text-align:center; color:var(--arena-muted); }
.score-draft__match-context strong { color:var(--arena-text); font-size:18px; line-height:1.4; font-weight:600; overflow-wrap:anywhere; }
.score-draft__match-context span { font-size:12px; }
.score-draft__player { grid-row:1; grid-column:1; min-height:340px; border:0; border-radius:0; padding:36px 28px 28px; background:transparent; box-shadow:none; text-align:center; color:var(--arena-text); transition:background .2s ease,color .2s ease; }
.score-draft__player:last-child { grid-column:3; }
.score-draft__player:hover { transform:none; background:color-mix(in srgb,var(--arena-text) 4%,transparent); }
.score-draft__player.is-selected { padding:36px 28px 28px; border:0; background:linear-gradient(180deg,color-mix(in srgb,var(--arena-text) 8%,transparent),transparent); box-shadow:inset 0 -3px 0 var(--arena-accent); }
.score-draft__player-head { justify-content:center; flex-direction:column; gap:12px; }
.score-draft__portrait { width:64px; height:64px; border-color:color-mix(in srgb,var(--arena-text) 25%,transparent); }
.score-draft__player-name { color:var(--arena-text); font-size:clamp(18px,2vw,25px); }
.score-draft__score { color:var(--arena-text); font-size:clamp(84px,9vw,150px); line-height:1; font-weight:650; }
.score-draft__player.has-draft .score-draft__score { color:var(--arena-text); }
.score-draft__score-caption,.score-draft__score-caption b { color:var(--arena-muted); }
.score-draft__check { display:none; }
.score-draft__players.has-selection .score-draft__player:not(.is-selected) .score-draft__player-name { color:var(--arena-muted); }
.score-draft__players.has-selection .score-draft__player:not(.is-selected) .score-draft__score { color:var(--scoring-arena-ivory); }
.score-draft__interaction { margin:0; border:0; border-top:1px solid color-mix(in srgb,var(--scoring-arena-edge) 55%,transparent); border-radius:0; padding:24px 32px; background:var(--scoring-arena-dock); }
.score-draft__adjusting,.score-draft__unit span,.score-draft__draft-summary,.score-draft__draft-summary span { color:var(--arena-muted); }
.score-draft__unit b,.score-draft__draft-summary strong { color:var(--arena-text); }
.score-draft__adjust { background:var(--scoring-arena-control); border-color:var(--scoring-arena-edge); color:var(--scoring-arena-ivory); }
.score-draft__adjust:hover:not(:disabled) { background:var(--scoring-arena-button-hover); border-color:var(--scoring-arena-gold); }
.score-draft__submit-area { border-top:0; padding-top:0; margin-top:18px; }
.score-draft__submit:disabled { background:transparent; color:var(--scoring-arena-muted); border-color:color-mix(in srgb,var(--scoring-arena-edge) 28%,transparent); }
.score-draft__player:focus-visible { outline-offset:-5px; }
@media(max-width:700px) {
 .score-draft { border-radius:18px; }
 .score-draft__players { grid-template-columns:repeat(2,minmax(0,1fr)); min-height:0; padding-top:64px; }
 .score-draft__match-context { grid-area:auto; position:absolute; inset-block-start:0; inset-inline:12px; height:64px; padding:10px; gap:4px; }
 .score-draft__match-context strong { font-size:13px; }
 .score-draft__match-context span { font-size:10px; }
 .score-draft__match-context span:last-child:not(:first-child) { display:none; }
 .score-draft__player,.score-draft__player.is-selected { grid-column:1; min-height:260px; padding:20px 12px; gap:14px; }
 .score-draft__player:last-child { grid-column:2; }
 .score-draft__player-head,.score-draft__player.is-selected .score-draft__player-head { padding:0; flex-wrap:nowrap; }
 .score-draft__portrait { width:46px; height:46px; }
 .score-draft__player-name { font-size:15px; }
 .score-draft__score { font-size:80px; }
 .score-draft__interaction { padding:20px 16px; }
}
@media(max-height:700px) and (min-width:701px) { .score-draft__players,.score-draft__player { min-height:260px; } .score-draft__score { font-size:90px; } .score-draft__portrait { width:44px; height:44px; } }

/* Reference-led opposing identities and full-half selection emphasis. */
@media(min-width:701px) {
 .score-draft__player { min-height:420px; padding:36px 38px 28px; align-content:space-between; }
 .score-draft__player.is-selected { padding:36px 38px 28px; }
 .score-draft__player-head { flex-direction:row; justify-content:flex-start; gap:18px; text-align:start; }
 .score-draft__player:last-child .score-draft__player-head { flex-direction:row-reverse; text-align:end; }
 .score-draft__portrait { width:78px; height:78px; }
 .score-draft__player-name { font-size:clamp(20px,2.1vw,30px); }
 .score-draft__score { font-size:clamp(110px,12vw,190px); }
 .score-draft__players { min-height:420px; }
 .score-draft__match-context { gap:20px; }
 .score-draft__interaction { display:grid; grid-template-columns:minmax(0,1fr); align-items:center; gap:0; padding:20px 40px; }
 .score-draft__submit-area { margin-top:14px; padding-inline-start:0; border:0; }
}
@media(max-height:760px) and (min-width:701px) {
 .score-draft__players,.score-draft__player { min-height:300px; }
 .score-draft__score { font-size:110px; }
 .score-draft__portrait { width:56px; height:56px; }
}
.score-draft__match-context span,.score-draft__match-context strong { unicode-bidi:plaintext; }

/* Scoring accents follow the active application theme. */
.score-draft { --scoring-text:var(--scoring-arena-gold, var(--accent-primary, #7D233D)); --scoring-edge:var(--scoring-arena-edge, var(--accent-primary, #7D233D)); --scoring-fill:var(--scoring-arena-support, #752B45); --arena-bg:var(--scoring-arena-main, #481629); --arena-text:var(--scoring-arena-ivory, #FFF9FA); --arena-muted:var(--scoring-arena-muted, #E8DADF); --arena-accent:var(--scoring-arena-gold, var(--accent-primary, #7D233D)); position:relative; isolation:isolate; border-color:color-mix(in srgb,var(--scoring-arena-edge, var(--accent-primary, #7D233D)) 48%,transparent); border-radius:24px; background:var(--scoring-arena-background,linear-gradient(135deg,#481629,#32111F 48%,#481629)); box-shadow:0 24px 64px #0003,inset 0 1px 0 color-mix(in srgb,var(--scoring-arena-gold, var(--accent-primary, #7D233D)) 20%,transparent); }
.score-draft__players { padding:12px 12px 0; }
.score-draft__player { position:relative; z-index:0; overflow:hidden; background:var(--scoring-arena-player,linear-gradient(140deg,#752B45,#32111F)); }
.score-draft__player::before { position:absolute; inset:0; z-index:-1; content:''; border-top:1px solid color-mix(in srgb, var(--scoring-arena-gold, var(--accent-primary, #7D233D)) 24%, transparent); background:radial-gradient(ellipse at 20% 0%,color-mix(in srgb, var(--scoring-arena-support, #752B45) 14%, transparent),transparent 70%); pointer-events:none; }
.score-draft__player:first-of-type { border-start-start-radius:24px; }
.score-draft__player.is-selected { background:var(--scoring-arena-player-selected,linear-gradient(140deg,#481629,#32111F)); box-shadow:inset 0 2px 0 var(--scoring-arena-gold, var(--accent-primary, #7D233D)),inset 0 -2px 0 var(--scoring-arena-edge, var(--accent-primary, #7D233D)); }
.score-draft__portrait { border:2px solid var(--scoring-text, #D4779B); box-shadow:0 0 0 5px color-mix(in srgb, var(--scoring-text) 5%, transparent),0 4px 18px #0005; }
.score-draft__player-name { color:var(--scoring-arena-ivory, #FFF9FA); font-family:Georgia,'Times New Roman',serif; font-weight:700; letter-spacing:-.025em; }
.score-draft__score { color:var(--scoring-arena-ivory, #FFF9FA); font-weight:750; text-shadow:0 4px 18px #0004; }
.score-draft__match-context { color:var(--arena-muted); }
.score-draft__match-context strong { font-family:Georgia,'Times New Roman',serif; font-size:21px; color:var(--scoring-arena-gold, var(--accent-primary, #7D233D)); }
.score-draft__match-context span:last-child:not(:first-child) { border-block:1px solid color-mix(in srgb, var(--scoring-edge) 40%, transparent); padding:14px 22px; font-size:16px; }
.score-draft__interaction { position:relative; background:var(--scoring-arena-dock); border-top:1px solid color-mix(in srgb, var(--scoring-arena-edge, var(--accent-primary, #7D233D)) 58%, transparent); box-shadow:inset 0 1px 0 color-mix(in srgb, var(--scoring-arena-gold, var(--accent-primary, #7D233D)) 18%, transparent); }
.score-draft__adjusting { color:var(--scoring-arena-gold, var(--accent-primary, #7D233D)); font-size:15px; }
.score-draft__adjust { border:1px solid var(--scoring-arena-edge, var(--accent-primary, #7D233D)); color:var(--scoring-arena-ivory, #FFF9FA); background:var(--scoring-arena-control); box-shadow:inset 0 1px 0 color-mix(in srgb, var(--scoring-arena-gold, var(--accent-primary, #7D233D)) 24%, transparent),0 5px 16px #0003; border-radius:14px; }
.score-draft__adjust:focus-visible,.score-draft__submit:focus-visible,.score-draft__reload:focus-visible,.score-draft__player:focus-visible { outline-color:var(--scoring-arena-gold, var(--accent-primary, #7D233D)); }
.score-draft__adjust:hover:not(:disabled) { background:var(--scoring-arena-button-hover); border-color:var(--scoring-arena-gold, var(--accent-primary, #7D233D)); }
.score-draft__adjust:disabled { opacity:.45; }
.score-draft__unit b { color:var(--scoring-arena-gold, var(--accent-primary, #7D233D)); }
.score-draft__submit { background:var(--scoring-arena-button); border:1px solid var(--scoring-arena-edge, var(--accent-primary, #7D233D)); color:var(--scoring-arena-ivory, #FFF9FA); box-shadow:inset 0 1px 0 color-mix(in srgb, var(--scoring-arena-gold, var(--accent-primary, #7D233D)) 32%, transparent),0 6px 20px #0004; }
.score-draft__submit:hover:not(:disabled) { background:var(--scoring-arena-button-hover); }
.score-draft__submit:disabled { background:var(--scoring-arena-darker); border-color:color-mix(in srgb, var(--scoring-arena-edge, var(--accent-primary, #7D233D)) 28%, transparent); color:var(--scoring-arena-muted, #E8DADF); box-shadow:none; }
.score-draft__draft-summary strong { color:var(--scoring-arena-gold, var(--accent-primary, #7D233D)); }
@media(min-width:900px) {
 .score-draft__player:first-of-type { clip-path:polygon(0 0,91% 0,100% 100%,0 100%); }
 .score-draft__player:last-child { clip-path:polygon(9% 0,100% 0,100% 100%,0 100%); }
 .score-draft__player-head { padding-inline:8px; }
}
@media(max-width:700px) { .score-draft__player-name { font-size:18px; } .score-draft__match-context strong { font-size:14px; } .score-draft__players { padding:68px 0 0; } .score-draft__interaction { padding:18px 14px; } }
</style>
