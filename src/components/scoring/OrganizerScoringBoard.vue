<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { canRemoveScoreWin } from '../../utils/organizerScoreActions.js';

const props = defineProps({
  players: { type: Array, default: () => [] },
  scores: { type: Array, default: () => [null, null] },
  confirmedScores: { type: Array, default: () => [null, null] },
  currentUnit: { type: Number, default: null },
  unitLabel: { type: String, default: '' },
  discipline: { type: String, default: '' },
  winningTarget: { type: Number, default: null },
  maximumUnits: { type: Number, default: null },
  currentBreakerId: { type: String, default: '' },
  currentBreakerName: { type: String, default: '' },
  nextBreakerName: { type: String, default: '' },
  statusLabel: { type: String, default: '' },
  isLive: { type: Boolean, default: false },
  completed: { type: Boolean, default: false },
  winnerId: { type: String, default: '' },
  canAdjust: { type: Boolean, default: false },
  canAdjustPlus: { type: Boolean, default: null },
  canAdjustMinus: { type: Boolean, default: null },
  scoreMetricLabel: { type: String, default: '' },
  quickCompletesOnPlus: { type: Boolean, default: false },
  canQuickComplete: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
  pendingCount: { type: Number, default: 0 },
  queueError: { type: String, default: '' },
  canRetryQueue: { type: Boolean, default: false },
  canDiscardQueue: { type: Boolean, default: false },
  supportsFinishClassification: { type: Boolean, default: false },
  enforceBreakerForBreakAndRun: { type: Boolean, default: true },
  finishSelection: { type: Object, default: null },
  finishDisabled: { type: Boolean, default: false },
  showFinishIntent: { type: Boolean, default: true },
  challengeContext: { type: Boolean, default: false },
});

const emit = defineEmits(['score-adjust', 'select-finish', 'retry-queue', 'discard-queue']);
const { locale } = useI18n();
const isArabic = computed(() => String(locale.value || '').toLowerCase().startsWith('ar'));
const tr = (en, ar) => isArabic.value ? ar : en;
const failedImages = ref(new Set());
const target = computed(() => {
  const explicit = Number(props.winningTarget);
  if (Number.isSafeInteger(explicit) && explicit > 0) return explicit;
  const bestOf = Number(props.maximumUnits);
  return Number.isSafeInteger(bestOf) && bestOf > 0 ? Math.ceil(bestOf / 2) : null;
});
const scoreMetricLabel = computed(() => props.scoreMetricLabel || tr('Match score', 'نتيجة المباراة'));
const progressSegments = computed(() => target.value && target.value <= 12 ? target.value : 0);

function playerFlag(player) {
  const emoji = player?.countryFlag || player?.country?.flag_emoji;
  if (emoji) return emoji;
  const code = String(player?.country?.iso2 || player?.countryCode || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return '';
  return [...code].map((letter) => String.fromCodePoint(127397 + letter.charCodeAt(0))).join('');
}

function countryLabel(player) {
  return player?.country?.name || player?.countryName || player?.country?.iso2 || player?.countryCode || '';
}

function initials(player) {
  return String(player?.name || player?.full_name || '').trim().slice(0, 1) || '—';
}

function imageKey(player) { return String(player?.id ?? ''); }

function imageFailed(player) {
  failedImages.value = new Set([...failedImages.value, imageKey(player)]);
}

function selectedFinish(player, type) {
  return props.finishSelection?.playerId === String(player?.id) && props.finishSelection?.type === type;
}

function canCompleteFromPlus(player) {
  return props.canQuickComplete
    && (!props.finishSelection || props.finishSelection.playerId === String(player?.id));
}

function canUsePlus(player) {
  return props.quickCompletesOnPlus ? canCompleteFromPlus(player) : props.canAdjust;
}

function progressFilled(index, segment) {
  const score = Number(props.scores[index]);
  if (!Number.isSafeInteger(score) || score <= 0 || !target.value) return false;
  const step = Math.ceil(target.value / progressSegments.value);
  return score >= target.value || score >= (segment + 1) * step;
}

function scoreLabel(index) {
  const value = props.scores[index];
  return value == null ? '—' : value;
}
</script>

<template>
  <section class="org-scoreboard" :class="{ 'org-scoreboard--challenge': challengeContext }" :aria-label="tr('Match scoreboard', 'لوحة نتيجة المباراة')">
    <article
      v-for="(player, index) in players"
      :key="player.id"
      class="org-score-player"
      :class="{ 'is-breaker': currentBreakerId === String(player.id), 'is-winner': completed && winnerId === String(player.id) }"
    >
      <header class="org-score-player__identity">
        <span class="org-score-player__portrait">
          <img
            v-if="player.image && !failedImages.has(imageKey(player))"
            :src="player.image"
            :alt="player.name"
            @error="imageFailed(player)"
          >
          <span v-else aria-hidden="true">{{ initials(player) }}</span>
        </span>
        <span class="org-score-player__heading">
          <span class="org-score-player__name">{{ player.name || player.full_name || tr('Player', 'اللاعب') }}</span>
          <span v-if="playerFlag(player) || countryLabel(player)" class="org-score-player__country" :aria-label="countryLabel(player)">
            <span v-if="playerFlag(player)" aria-hidden="true">{{ playerFlag(player) }}</span>
            <span v-if="countryLabel(player)">{{ countryLabel(player) }}</span>
          </span>
        </span>
        <span v-if="currentBreakerId === String(player.id)" class="org-score-player__breaker">{{ tr('To break', 'ضربة البداية') }}</span>
        <span v-if="completed && winnerId === String(player.id)" class="org-score-player__winner">{{ tr('Winner', 'الفائز') }}</span>
      </header>

      <strong class="org-score-player__score" :aria-label="`${player.name}: ${scoreLabel(index)}`">
        {{ completed && winnerId === String(player.id) && scores[index] == null ? tr('Winner', 'الفائز') : scoreLabel(index) }}
      </strong>
      <span class="org-score-player__committed">
        <template v-if="pendingCount && scores[index] !== confirmedScores[index]">
          {{ tr('Confirmed', 'المعتمد') }} <b>{{ confirmedScores[index] ?? '—' }}</b>
        </template>
        <template v-else>{{ scoreMetricLabel }}</template>
      </span>

      <div class="org-score-player__actions" role="group" :aria-label="tr('Score adjustments for {name}', 'تعديلات نتيجة {name}').replace('{name}', player.name || player.full_name || '')">
        <button
          type="button"
          class="org-score-button org-score-button--minus"
          :disabled="!(canAdjustMinus ?? canAdjust) || !canRemoveScoreWin(scores[index])"
          :aria-label="tr('Subtract one scoring unit for {name}', 'خصم وحدة تسجيل واحدة من {name}').replace('{name}', player.name || player.full_name || '')"
          @click="emit('score-adjust', player.id, 'minus')"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h14" /></svg>
        </button>
        <button
          type="button"
          class="org-score-button org-score-button--plus"
          :disabled="!canUsePlus(player) || !(canAdjustPlus ?? canAdjust)"
          :aria-label="(quickCompletesOnPlus ? tr('Complete the current unit for {name}', 'إنهاء الوحدة الحالية لـ {name}') : tr('Add one scoring unit for {name}', 'إضافة وحدة تسجيل واحدة إلى {name}')).replace('{name}', player.name || player.full_name || '')"
          @click="emit('score-adjust', player.id, 'plus')"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
        </button>
      </div>

      <div v-if="supportsFinishClassification" class="org-score-player__finishes" :aria-label="tr('Rack finish classification', 'تصنيف نهاية الشوط')">
        <button
          type="button"
          :class="{ 'is-selected': selectedFinish(player, 'break_and_run') }"
          :disabled="finishDisabled || (enforceBreakerForBreakAndRun && currentBreakerId !== String(player.id) && !selectedFinish(player, 'break_and_run'))"
          :aria-pressed="selectedFinish(player, 'break_and_run')"
          :title="enforceBreakerForBreakAndRun && currentBreakerId !== String(player.id) ? tr('The rack winner must be the recorded breaker.', 'يجب أن يكون الفائز بالشوط هو لاعب ضربة البداية المسجل.') : ''"
          @click="emit('select-finish', player.id, 'break_and_run')"
        >{{ tr('Break & Run', 'ضربة بداية وإنهاء') }}</button>
        <button
          type="button"
          :class="{ 'is-selected': selectedFinish(player, 'runout') }"
          :disabled="finishDisabled"
          :aria-pressed="selectedFinish(player, 'runout')"
          @click="emit('select-finish', player.id, 'runout')"
        >{{ tr('Runout', 'إنهاء الطاولة') }}</button>
      </div>
    </article>

    <aside class="org-score-context" :class="{ 'org-score-context--challenge': challengeContext }">
      <template v-if="challengeContext">
        <div class="org-score-context__challenge-heading">
          <svg aria-hidden="true"><use href="#h-ball" /></svg>
          <span>{{ discipline || unitLabel }}</span>
        </div>
        <div class="org-score-context__challenge-unit">
          <span>{{ unitLabel }} {{ currentUnit ?? '—' }}</span>
          <b v-if="target">{{ tr('First to', 'الأول إلى') }} {{ target }}</b>
          <b v-else-if="maximumUnits">{{ tr('Best of', 'الأفضل من') }} {{ maximumUnits }}</b>
        </div>
        <div v-if="progressSegments" class="org-score-context__challenge-progress" :aria-label="tr('Match progress', 'تقدم المباراة')">
          <div class="org-score-context__challenge-progress-heading">
            <span>{{ tr('Match progress', 'تقدم المباراة') }}</span>
            <strong>{{ scoreLabel(0) }} <i>–</i> {{ scoreLabel(1) }}</strong>
          </div>
          <div v-for="(player, index) in players" :key="player.id" class="org-score-context__progress-row">
            <span>{{ player.name || player.full_name }}</span>
            <div class="org-score-context__segments">
              <i v-for="segment in progressSegments" :key="segment" :class="{ 'is-filled': progressFilled(index, segment - 1), 'is-leading': index === 0 ? Number(scores[0]) > Number(scores[1]) : Number(scores[1]) > Number(scores[0]) }"></i>
            </div>
          </div>
        </div>
        <div v-else class="org-score-context__scoreline"><span>{{ scoreMetricLabel }}</span><b>{{ scoreLabel(0) }} <i>–</i> {{ scoreLabel(1) }}</b></div>
        <div class="org-score-context__challenge-breaker">
          <span><svg aria-hidden="true"><use href="#i-user" /></svg>{{ tr('Current breaker', 'لاعب ضربة البداية') }}</span>
          <b>{{ currentBreakerName || tr('Not available', 'غير متاح') }}</b>
          <small v-if="nextBreakerName">{{ tr('Next', 'التالي') }} · {{ nextBreakerName }}</small>
        </div>
        <div class="org-score-context__challenge-sync" role="status" aria-live="polite" :class="{ 'is-saving': saving, 'is-completed': completed }">
          <svg aria-hidden="true"><use :href="saving ? '#org-clock' : '#org-check-circle'" /></svg>
          <span v-if="saving">{{ tr('Saving score', 'جارٍ حفظ النتيجة') }}<template v-if="pendingCount > 1"> · {{ pendingCount }}</template></span>
          <span v-else-if="completed">{{ tr('Final result · read only', 'النتيجة النهائية · للقراءة فقط') }}</span>
          <span v-else>{{ statusLabel }} · {{ tr('Synced with match server', 'متزامن مع خادم المباراة') }}</span>
        </div>
      </template>
      <template v-else>
        <div class="org-score-context__discipline">{{ discipline || unitLabel }}</div>
        <div class="org-score-context__unit">
          <span>{{ unitLabel }} {{ currentUnit ?? '—' }}</span>
          <b v-if="target">{{ tr('First to', 'الأول إلى') }} {{ target }}</b>
          <b v-else-if="maximumUnits">{{ tr('Best of', 'الأفضل من') }} {{ maximumUnits }}</b>
        </div>
        <div v-if="progressSegments" class="org-score-context__progress" :aria-label="tr('Match progress', 'تقدم المباراة')">
          <div v-for="(player, index) in players" :key="player.id" class="org-score-context__progress-row">
            <span>{{ player.name || player.full_name }}</span>
            <div class="org-score-context__segments">
              <i v-for="segment in progressSegments" :key="segment" :class="{ 'is-filled': progressFilled(index, segment - 1), 'is-leading': index === 0 ? Number(scores[0]) > Number(scores[1]) : Number(scores[1]) > Number(scores[0]) }"></i>
            </div>
          </div>
          <strong>{{ scoreLabel(0) }} <i>–</i> {{ scoreLabel(1) }}</strong>
        </div>
        <div v-else class="org-score-context__scoreline"><span>{{ scoreMetricLabel }}</span><b>{{ scoreLabel(0) }} <i>–</i> {{ scoreLabel(1) }}</b></div>
        <div class="org-score-context__breaker">
          <span>{{ tr('Current breaker', 'لاعب ضربة البداية') }}</span>
          <b>{{ currentBreakerName || tr('Not available', 'غير متاح') }}</b>
          <small v-if="nextBreakerName">{{ tr('Next', 'التالي') }} · {{ nextBreakerName }}</small>
        </div>
        <div class="org-score-context__sync" role="status" aria-live="polite">
          <i :class="{ 'is-saving': saving }"></i>
          <span v-if="saving">{{ tr('Saving score', 'جارٍ حفظ النتيجة') }}<template v-if="pendingCount > 1"> · {{ pendingCount }}</template></span>
          <span v-else-if="completed">{{ tr('Final result · read only', 'النتيجة النهائية · للقراءة فقط') }}</span>
          <span v-else>{{ statusLabel }} · {{ tr('Synced with match server', 'متزامن مع خادم المباراة') }}</span>
        </div>
      </template>
    </aside>

    <section v-if="showFinishIntent && supportsFinishClassification && finishSelection" class="org-score-finish-intent" role="status">
      <div>
        <strong>{{ tr('Finish classification selected', 'تم تحديد تصنيف نهاية الشوط') }}</strong>
        <span>{{ finishSelection.type === 'break_and_run' ? tr('Break & Run', 'ضربة بداية وإنهاء') : tr('Runout', 'إنهاء الطاولة') }} · {{ players.find((player) => String(player.id) === finishSelection.playerId)?.name }}</span>
      </div>
      <button type="button" class="org-score-finish-intent__clear" @click="emit('select-finish', finishSelection.playerId, finishSelection.type)">
        {{ tr('Clear selection', 'إلغاء التحديد') }}
      </button>
      <p>{{ quickCompletesOnPlus ? tr('Press the selected winner’s + to save this classification and finish the rack.', 'اضغط + للفائز المحدد لحفظ التصنيف وإنهاء الشوط.') : tr('Complete the rack to save this classification. Score adjustments are paused until it is cleared or completed.', 'أنه الشوط لحفظ هذا التصنيف. تتوقف تعديلات النتيجة حتى إلغائه أو إنهاء الشوط.') }}</p>
    </section>

    <div v-if="queueError" class="org-score-queue-error" role="alert">
      <span>{{ queueError }}</span>
      <div>
        <button v-if="canRetryQueue" type="button" @click="emit('retry-queue')">{{ tr('Retry scoring', 'إعادة محاولة التسجيل') }}</button>
        <button v-if="canDiscardQueue" type="button" @click="emit('discard-queue')">{{ tr('Discard blocked actions', 'إزالة التعديلات المتوقفة') }}</button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.org-scoreboard {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(205px, .43fr) minmax(0, 1fr);
  grid-template-areas: "player-one context player-two";
  align-items: stretch;
  gap: 14px;
}
.org-score-player:first-child { grid-area: player-one; }
.org-score-player:nth-child(2) { grid-area: player-two; }
.org-score-context { grid-area: context; }
.org-score-player,
.org-score-context {
  min-width: 0;
  border: 1px solid var(--border-subtle);
  border-radius: 16px;
  background: var(--surface-1);
  box-shadow: var(--shadow-sm);
}
.org-score-player {
  display: grid;
  grid-template-rows: auto minmax(94px, 1fr) auto auto auto;
  align-content: stretch;
  padding: clamp(16px, 2vw, 26px);
  transition: border-color .16s ease, background-color .16s ease;
}
.org-score-player.is-breaker { border-color: color-mix(in srgb, var(--accent-border) 60%, var(--border-subtle)); }
.org-score-player.is-winner { border-color: var(--accent-active); }
.org-score-player__identity { display: flex; min-width: 0; align-items: center; gap: 13px; }
.org-score-player__portrait { display: grid; width: clamp(58px, 7vw, 94px); aspect-ratio: 1; flex: none; place-items: center; overflow: hidden; border: 2px solid var(--border-strong); border-radius: 50%; color: var(--text-primary); background: var(--surface-2); font-size: 26px; font-weight: 750; }
.org-scoreboard--challenge .org-score-player__portrait { position: relative; display: grid; height: clamp(58px, 7vw, 94px); min-height: 0; }
.org-score-player.is-breaker .org-score-player__portrait { border-color: var(--accent-primary); }
.org-score-player__portrait img { width: 100%; height: 100%; object-fit: cover; }
.org-scoreboard--challenge .org-score-player__portrait img { position: absolute; inset: 0; display: block; object-position: center 75%; }
.org-score-player__heading { display: grid; min-width: 0; gap: 4px; }
.org-score-player__name { overflow-wrap: anywhere; color: var(--text-primary); font-size: clamp(16px, 1.8vw, 26px); font-weight: 760; letter-spacing: -.025em; line-height: 1.15; unicode-bidi: plaintext; }
.org-score-player__country { display: flex; align-items: center; gap: 6px; color: var(--text-secondary); font-size: 12px; }
.org-score-player__country > span:first-child { font-size: 19px; line-height: 1; }
.org-score-player__breaker,
.org-score-player__winner { flex: none; margin-inline-start: auto; border: 1px solid var(--accent-border); border-radius: 999px; padding: 5px 8px; color: var(--accent-text); background: color-mix(in srgb, var(--accent-primary) 9%, var(--surface-1)); font-size: 10px; font-weight: 750; white-space: nowrap; }
.org-score-player__winner { color: var(--on-accent); background: var(--accent-primary); }
.org-score-player__score { display: grid; place-items: center; overflow-wrap: anywhere; color: var(--text-primary); font-size: clamp(82px, 11vw, 154px); font-weight: 760; font-variant-numeric: tabular-nums; letter-spacing: -.08em; line-height: .95; }
.org-score-player__committed { min-height: 19px; color: var(--text-muted); font-size: 11px; text-align: center; }
.org-score-player__committed b { color: var(--text-secondary); font-variant-numeric: tabular-nums; }
.org-score-player__actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 13px; border-bottom: 1px solid var(--border-subtle); padding-bottom: 14px; }
.org-score-button { display: grid; min-height: 56px; place-items: center; border: 1px solid var(--border-strong); border-radius: 11px; color: var(--text-primary); background: var(--surface-2); cursor: pointer; transition: border-color .16s ease, background-color .16s ease, transform .16s ease; }
.org-score-button:hover:not(:disabled) { border-color: var(--accent-border); transform: translateY(-1px); }
.org-score-button:disabled { cursor: not-allowed; opacity: .45; }
.org-score-button svg { width: 26px; height: 26px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-width: 2; }
.org-score-button--plus { border-color: var(--accent-border); color: var(--on-accent); background: var(--accent-primary); }
.org-score-player__finishes { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.org-score-player__finishes button { min-height: 38px; flex: 1 1 90px; border: 1px solid var(--border-strong); border-radius: 999px; padding-inline: 10px; color: var(--text-secondary); background: transparent; font: inherit; font-size: 11px; font-weight: 700; cursor: pointer; }
.org-score-player__finishes button:hover:not(:disabled) { border-color: var(--accent-border); color: var(--text-primary); }
.org-score-player__finishes button.is-selected { border-color: var(--accent-primary); color: var(--text-primary); background: color-mix(in srgb, var(--accent-primary) 18%, var(--surface-1)); }
.org-score-player__finishes button:disabled { cursor: not-allowed; opacity: .48; }
.org-score-context { display: grid; align-content: center; justify-items: stretch; gap: 16px; padding: 18px 15px; text-align: center; }
.org-score-context__discipline { color: var(--text-primary); font-size: 15px; font-weight: 750; }
.org-score-context__unit { display: grid; gap: 3px; border: 1px solid var(--border-subtle); border-radius: 12px; padding: 13px 10px; background: var(--surface-2); }
.org-score-context__unit span { color: var(--text-secondary); font-size: 12px; }
.org-score-context__unit b { color: var(--accent-text); font-size: 17px; }
.org-score-context__progress { display: grid; gap: 9px; }
.org-score-context__progress-row { display: grid; grid-template-columns: minmax(55px, .8fr) minmax(0, 1fr); align-items: center; gap: 5px; }
.org-score-context__progress-row > span { overflow: hidden; color: var(--text-secondary); font-size: 9px; text-overflow: ellipsis; white-space: nowrap; text-align: start; }
.org-score-context__segments { display: flex; gap: 4px; }
.org-score-context__segments > i { width: 100%; height: 7px; border-radius: 999px; background: var(--surface-2); }
.org-score-context__segments > i.is-filled { background: var(--accent-primary); }
.org-score-context__segments > i.is-leading.is-filled { background: var(--accent-hover); }
.org-score-context__progress > strong,
.org-score-context__scoreline b { color: var(--text-primary); font-size: 19px; font-variant-numeric: tabular-nums; }
.org-score-context__progress > strong i,
.org-score-context__scoreline b i { padding-inline: 7px; color: var(--text-muted); font-style: normal; }
.org-score-context__scoreline { display: grid; gap: 4px; }
.org-score-context__scoreline > span,
.org-score-context__breaker > span { color: var(--text-muted); font-size: 10px; }
.org-score-context__breaker { display: grid; gap: 4px; border-top: 1px solid var(--border-subtle); padding-top: 12px; }
.org-score-context__breaker b { color: var(--text-primary); font-size: 12px; line-height: 1.35; }
.org-score-context__breaker small { color: var(--text-secondary); font-size: 10px; }
.org-score-context__sync { display: flex; align-items: center; justify-content: center; gap: 7px; color: var(--text-muted); font-size: 10px; }
.org-score-context__sync i { width: 7px; height: 7px; border-radius: 50%; background: var(--live, #348756); }
.org-score-context__sync i.is-saving { background: var(--warning, #b48436); animation: org-score-pulse 1s ease-in-out infinite; }
.org-score-context--challenge { display: grid; align-content: center; justify-items: stretch; gap: 13px; padding: 17px 14px; text-align: start; }
.org-score-context__challenge-heading { display: flex; min-width: 0; align-items: center; gap: 9px; color: var(--text-primary); font-size: 14px; font-weight: 760; line-height: 1.2; }
.org-score-context__challenge-heading svg { width: 30px; height: 30px; flex: none; border: 1px solid var(--accent-border); border-radius: 9px; padding: 6px; color: var(--accent-text); background: color-mix(in srgb, var(--accent-primary) 8%, var(--surface-1)); fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.org-score-context__challenge-unit { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: 7px; border: 1px solid var(--border-subtle); border-radius: 10px; padding: 9px 10px; background: var(--surface-2); }
.org-score-context__challenge-unit span { color: var(--text-secondary); font-size: 11px; white-space: nowrap; }
.org-score-context__challenge-unit b { color: var(--accent-text); font-size: 13px; text-align: end; white-space: nowrap; }
.org-score-context__challenge-progress { display: grid; gap: 9px; }
.org-score-context__challenge-progress-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; border-bottom: 1px solid var(--border-subtle); padding-bottom: 7px; }
.org-score-context__challenge-progress-heading > span { color: var(--text-muted); font-size: 10px; font-weight: 650; }
.org-score-context__challenge-progress-heading > strong { color: var(--text-primary); font-size: 17px; font-variant-numeric: tabular-nums; }
.org-score-context__challenge-progress-heading i { padding-inline: 5px; color: var(--text-muted); font-style: normal; }
.org-score-context--challenge .org-score-context__progress-row { grid-template-columns: minmax(0, .8fr) minmax(0, 1fr); align-items: center; gap: 8px; }
.org-score-context--challenge .org-score-context__progress-row > span { font-size: 10px; }
.org-score-context--challenge .org-score-context__segments { gap: 3px; }
.org-score-context--challenge .org-score-context__segments > i { height: 7px; }
.org-score-context__challenge-breaker { display: grid; gap: 4px; border-top: 1px solid var(--border-subtle); padding-top: 10px; }
.org-score-context__challenge-breaker > span { display: flex; align-items: center; gap: 6px; color: var(--text-muted); font-size: 10px; }
.org-score-context__challenge-breaker svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.org-score-context__challenge-breaker b { color: var(--text-primary); font-size: 12px; line-height: 1.3; unicode-bidi: plaintext; }
.org-score-context__challenge-breaker small { color: var(--text-secondary); font-size: 10px; }
.org-score-context__challenge-sync { display: flex; min-width: 0; align-items: center; justify-content: flex-start; gap: 7px; color: var(--text-muted); font-size: 10px; line-height: 1.4; }
.org-score-context__challenge-sync svg { width: 15px; height: 15px; flex: none; fill: none; stroke: var(--live, #348756); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.org-score-context__challenge-sync.is-saving svg { stroke: var(--warning, #b48436); }
.org-score-context__challenge-sync.is-completed svg { stroke: var(--text-secondary); }
.org-score-finish-intent,
.org-score-queue-error { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 5px 12px; border: 1px solid var(--accent-border); border-radius: 12px; padding: 12px 15px; background: color-mix(in srgb, var(--accent-primary) 8%, var(--surface-1)); }
.org-score-finish-intent > div { display: grid; gap: 4px; }
.org-score-finish-intent strong { color: var(--text-primary); font-size: 12px; }
.org-score-finish-intent span,
.org-score-finish-intent p { margin: 0; color: var(--text-secondary); font-size: 11px; }
.org-score-finish-intent p { grid-column: 1 / -1; }
.org-score-finish-intent__clear,
.org-score-queue-error button { min-height: 36px; border: 1px solid var(--border-strong); border-radius: 8px; padding-inline: 11px; color: var(--text-primary); background: var(--surface-2); font: inherit; font-size: 11px; font-weight: 700; cursor: pointer; }
.org-score-queue-error { border-color: color-mix(in srgb, var(--danger, #a12d2d) 45%, var(--border-subtle)); background: color-mix(in srgb, var(--danger, #a12d2d) 6%, var(--surface-1)); }
.org-score-queue-error > span { color: var(--text-primary); font-size: 12px; }
.org-score-queue-error > div { display: flex; flex-wrap: wrap; gap: 7px; }
.org-score-queue-error button:first-child { border-color: var(--accent-border); background: color-mix(in srgb, var(--accent-primary) 13%, var(--surface-1)); }
button:focus-visible { outline: 3px solid var(--focus-ring); outline-offset: 2px; }
@keyframes org-score-pulse { 50% { opacity: .4; } }

@media (max-width: 920px) {
  .org-scoreboard { grid-template-columns: minmax(0, 1fr) minmax(150px, .42fr) minmax(0, 1fr); gap: 10px; }
  .org-score-player { padding: 14px; }
  .org-score-player__identity { gap: 9px; }
  .org-score-player__score { font-size: clamp(76px, 12vw, 118px); }
}
@media (max-width: 660px) {
  .org-scoreboard { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-areas: "player-one player-two" "context context"; gap: 9px; }
  .org-score-player { grid-row: 1; padding: 12px 10px; }
  .org-score-player__identity { align-items: flex-start; flex-wrap: wrap; gap: 7px; }
  .org-score-player__portrait { width: 46px; }
  .org-scoreboard--challenge .org-score-player__portrait { height: 46px; }
  .org-score-player__heading { flex: 1 1 calc(100% - 55px); align-self: center; }
  .org-score-player__name { font-size: 14px; }
  .org-score-player__country { font-size: 10px; }
  .org-score-player__country > span:first-child { font-size: 15px; }
  .org-score-player__breaker,
  .org-score-player__winner { margin-inline-start: 0; padding: 4px 7px; font-size: 9px; }
  .org-score-player__score { min-height: 76px; font-size: clamp(58px, 17vw, 82px); }
  .org-score-player__actions { gap: 7px; margin-top: 7px; padding-bottom: 9px; }
  .org-score-button { min-height: 48px; }
  .org-score-player__finishes { gap: 6px; margin-top: 8px; }
  .org-score-player__finishes button { min-height: 35px; flex-basis: 100%; font-size: 10px; }
  .org-score-context { grid-column: 1 / -1; grid-row: 2; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: center; gap: 10px; padding: 12px; }
  .org-score-context__discipline { grid-column: 1 / -1; }
  .org-score-context__unit { padding: 8px; }
  .org-score-context__progress { grid-column: 1 / -1; }
  .org-score-context__progress-row { grid-template-columns: minmax(52px, .55fr) minmax(0, 1fr); }
  .org-score-context__breaker { min-height: 55px; align-content: center; }
  .org-score-context__sync { grid-column: 1 / -1; }
  .org-score-context--challenge { grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); grid-template-areas: 'heading unit' 'progress progress' 'breaker sync'; align-items: center; gap: 11px 14px; padding: 13px 14px; }
  .org-score-context__challenge-heading { grid-area: heading; font-size: 14px; }
  .org-score-context__challenge-unit { grid-area: unit; padding: 8px 10px; }
  .org-score-context__challenge-progress,
  .org-score-context--challenge > .org-score-context__scoreline { grid-area: progress; }
  .org-score-context__challenge-breaker { grid-area: breaker; min-height: 48px; align-content: center; }
  .org-score-context__challenge-sync { grid-area: sync; justify-content: flex-end; }
  .org-score-context--challenge .org-score-context__progress-row { grid-template-columns: minmax(72px, .55fr) minmax(0, 1fr); }
  .org-score-finish-intent,
  .org-score-queue-error { grid-column: 1 / -1; grid-template-columns: 1fr; }
  .org-score-finish-intent__clear { justify-self: start; }
}
@media (max-width: 380px) {
  .org-score-context--challenge { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'heading' 'unit' 'progress' 'breaker' 'sync'; gap: 10px; }
  .org-score-context__challenge-unit { justify-content: flex-start; gap: 14px; }
  .org-score-context__challenge-sync { justify-content: flex-start; }
}
@media (prefers-reduced-motion: reduce) {
  .org-score-context__sync i.is-saving { animation: none; }
  .org-score-button { transition: none; }
}
</style>
