<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  leagueName: { type: String, default: '' },
  eligiblePlayers: { type: Number, default: null },
  maxPlayers: { type: [Number, String], default: null },
  expectedRounds: { type: Number, default: null },
  expectedMatches: { type: Number, default: null },
  registrationOpen: { type: Boolean, default: null },
  canGenerate: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
  error: { type: String, default: '' },
  fieldErrors: { type: Array, default: () => [] },
});
const emit = defineEmits(['close', 'generate']);
const { t, locale } = useI18n();
const scheduleMatches = ref(true);
const cancelButton = ref(null);
const dialog = ref(null);
const savedFocus = ref(null);
const cannotGenerateReason = computed(() => {
  if (props.canGenerate) return '';
  if (props.eligiblePlayers != null && props.eligiblePlayers < 2) return t('organizer.leagueLifecycle.generateFixturesNeedsPlayers');
  return t('organizer.leagueLifecycle.generateFixturesWaiting');
});

function onKeydown(event) {
  if (event.key === 'Escape' && !props.saving) {
    emit('close');
    return;
  }
  if (event.key !== 'Tab' || !dialog.value) return;
  const items = [...dialog.value.querySelectorAll('button:not(:disabled), input:not(:disabled), a[href]')];
  if (!items.length) return;
  const first = items[0];
  const last = items.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

onMounted(() => {
  savedFocus.value = document.activeElement;
  document.addEventListener('keydown', onKeydown);
  cancelButton.value?.focus();
});
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown);
  savedFocus.value?.focus?.();
});
</script>

<template>
  <Teleport to="body">
    <div class="league-fixture-dialog-backdrop" @click.self="!saving && emit('close')">
      <section ref="dialog" class="league-fixture-dialog" role="dialog" aria-modal="true" aria-labelledby="league-fixture-title" aria-describedby="league-fixture-description" :dir="locale === 'ar' ? 'rtl' : 'ltr'">
        <header class="league-fixture-dialog__header">
          <span class="league-fixture-dialog__icon" aria-hidden="true"><svg class="org-icon"><use href="#org-calendar" /></svg></span>
          <div>
            <p class="league-fixture-dialog__eyebrow">{{ leagueName }}</p>
            <h2 id="league-fixture-title">{{ t('organizer.leagueLifecycle.generateFixturesTitle') }}</h2>
            <p id="league-fixture-description">{{ t('organizer.leagueLifecycle.generateFixturesDescription') }}</p>
          </div>
          <button class="league-fixture-dialog__close" type="button" :aria-label="t('common.actions.close')" :disabled="saving" @click="emit('close')">×</button>
        </header>

        <section class="league-fixture-dialog__summary" :aria-label="t('organizer.leagueLifecycle.fixtureSummary')">
          <div><span>{{ t('organizer.leagueLifecycle.approvedEligiblePlayers') }}</span><strong><bdi dir="ltr">{{ eligiblePlayers ?? '—' }}<template v-if="maxPlayers !== null && maxPlayers !== ''"> / {{ maxPlayers }}</template></bdi></strong></div>
          <div><span>{{ t('organizer.leagueLifecycle.expectedFixtureRounds') }}</span><strong><bdi dir="ltr">{{ expectedRounds ?? '—' }}</bdi></strong></div>
          <div><span>{{ t('organizer.leagueLifecycle.expectedTotalMatches') }}</span><strong><bdi dir="ltr">{{ expectedMatches ?? '—' }}</bdi></strong></div>
          <div><span>{{ t('organizer.leagueManagement.registrationState') }}</span><strong>{{ registrationOpen === null ? t('common.status.unavailable') : t(registrationOpen ? 'organizer.leagueManagement.registrationOpen' : 'organizer.leagueManagement.registrationClosed') }}</strong></div>
        </section>

        <fieldset class="league-fixture-dialog__scheduling" :disabled="saving">
          <legend>{{ t('organizer.leagueLifecycle.schedulingChoice') }}</legend>
          <label class="league-fixture-dialog__choice" :class="{ 'is-selected': scheduleMatches === false }">
            <input v-model="scheduleMatches" type="radio" :value="false" name="league-fixture-scheduling">
            <span><strong>{{ t('organizer.leagueLifecycle.generateWithoutScheduling') }}</strong><small>{{ t('organizer.leagueLifecycle.generateWithoutSchedulingHelp') }}</small></span>
          </label>
          <label class="league-fixture-dialog__choice" :class="{ 'is-selected': scheduleMatches === true }">
            <input v-model="scheduleMatches" type="radio" :value="true" name="league-fixture-scheduling">
            <span><strong>{{ t('organizer.leagueLifecycle.generateWithAutomaticScheduling') }}</strong><small>{{ t('organizer.leagueLifecycle.generateWithAutomaticSchedulingHelp') }}</small></span>
          </label>
        </fieldset>

        <p v-if="cannotGenerateReason" class="league-fixture-dialog__notice" role="status">{{ cannotGenerateReason }}</p>
        <p class="league-fixture-dialog__warning"><svg class="org-icon" aria-hidden="true"><use href="#org-alert" /></svg><span>{{ t('organizer.leagueLifecycle.generateFixturesNotice') }}</span></p>
        <div v-if="error" class="league-fixture-dialog__error" role="alert">{{ error }}</div>
        <ul v-if="fieldErrors.length" class="league-fixture-dialog__field-errors" role="alert">
          <li v-for="(item, index) in fieldErrors" :key="`${item.field}-${index}`"><strong v-if="item.field">{{ item.field }}:</strong> {{ item.message }}</li>
        </ul>
        <footer class="league-fixture-dialog__actions">
          <button ref="cancelButton" class="org-button org-button--outline" type="button" :disabled="saving" @click="emit('close')">{{ t('common.actions.cancel') }}</button>
          <button class="org-button org-button--gold" type="button" :disabled="saving || !canGenerate" @click="emit('generate', scheduleMatches)">
            <span v-if="saving" class="league-fixture-dialog__spinner" aria-hidden="true"></span>
            {{ saving ? t('organizer.common.saving') : t('organizer.leagueLifecycle.generateFixturesAndStart') }}
          </button>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.league-fixture-dialog-backdrop{position:fixed;inset:0;z-index:1400;display:grid;place-items:center;padding:24px;background:rgba(24,15,17,.58);backdrop-filter:blur(5px)}
.league-fixture-dialog{width:min(100%,650px);max-height:min(90dvh,800px);overflow:auto;padding:28px;border:1px solid var(--border-subtle);border-radius:20px;background:var(--surface-1);color:var(--text-primary);box-shadow:0 28px 80px rgba(25,12,16,.32)}
.league-fixture-dialog__header{display:grid;grid-template-columns:52px 1fr 36px;align-items:start;gap:15px}.league-fixture-dialog__icon{width:52px;height:52px;display:grid;place-items:center;border-radius:50%;background:var(--accent-soft);color:var(--accent-text)}.league-fixture-dialog__icon .org-icon{width:23px;height:23px}.league-fixture-dialog__eyebrow{margin:0 0 5px;color:var(--text-muted);font-size:12px;font-weight:700}.league-fixture-dialog h2{margin:0;font-size:23px;letter-spacing:-.035em}.league-fixture-dialog__header p:last-child{margin:7px 0 0;color:var(--text-secondary);font-size:14px;line-height:1.55}.league-fixture-dialog__close{width:36px;height:36px;border:0;border-radius:9px;background:transparent;color:var(--text-secondary);font-size:24px;cursor:pointer}.league-fixture-dialog__close:hover{background:var(--surface-2)}
.league-fixture-dialog__summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;margin:23px 0 20px;overflow:hidden;border:1px solid var(--border-subtle);border-radius:12px;background:var(--border-subtle)}.league-fixture-dialog__summary div{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px;background:var(--surface-2)}.league-fixture-dialog__summary span{color:var(--text-secondary);font-size:12px}.league-fixture-dialog__summary strong{font-size:15px}
.league-fixture-dialog__scheduling{display:grid;gap:9px;margin:0;padding:0;border:0}.league-fixture-dialog__scheduling legend{margin-bottom:9px;font-size:13px;font-weight:800}.league-fixture-dialog__choice{display:flex;align-items:flex-start;gap:11px;padding:13px;border:1px solid var(--border-subtle);border-radius:11px;background:var(--surface-1);cursor:pointer}.league-fixture-dialog__choice.is-selected{border-color:var(--accent-border);background:var(--accent-soft)}.league-fixture-dialog__choice input{margin:3px 0 0;accent-color:var(--accent-primary)}.league-fixture-dialog__choice span{display:grid;gap:4px}.league-fixture-dialog__choice strong{font-size:13px}.league-fixture-dialog__choice small{color:var(--text-secondary);font-size:12px;line-height:1.45}
.league-fixture-dialog__notice,.league-fixture-dialog__warning,.league-fixture-dialog__error{display:flex;gap:9px;align-items:flex-start;margin:14px 0 0;padding:11px 12px;border-radius:10px;font-size:12px;line-height:1.5}.league-fixture-dialog__notice{background:var(--surface-2);color:var(--text-secondary)}.league-fixture-dialog__warning{background:var(--accent-soft);color:var(--text-primary)}.league-fixture-dialog__warning .org-icon{flex:none;width:17px;color:var(--accent-text)}.league-fixture-dialog__error,.league-fixture-dialog__field-errors{border:1px solid color-mix(in srgb,var(--danger) 35%,var(--border-subtle));background:color-mix(in srgb,var(--danger) 9%,var(--surface-1));color:var(--danger)}.league-fixture-dialog__field-errors{margin:8px 0 0;padding:11px 12px 11px 31px;border-radius:10px;font-size:12px;line-height:1.55}.league-fixture-dialog__actions{display:flex;justify-content:flex-end;gap:10px;margin-top:22px}.league-fixture-dialog__spinner{display:inline-block;width:13px;height:13px;margin-inline-end:7px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;vertical-align:-2px;animation:league-fixture-spin .7s linear infinite}@keyframes league-fixture-spin{to{transform:rotate(360deg)}}
@media(max-width:600px){.league-fixture-dialog-backdrop{align-items:end;padding:10px 10px calc(14px + env(safe-area-inset-bottom))}.league-fixture-dialog{max-height:calc(100dvh - 30px - env(safe-area-inset-bottom));padding:20px 16px;border-radius:17px}.league-fixture-dialog__header{grid-template-columns:42px 1fr 32px;gap:10px}.league-fixture-dialog__icon{width:42px;height:42px}.league-fixture-dialog h2{font-size:20px}.league-fixture-dialog__header p:last-child{font-size:13px}.league-fixture-dialog__summary div{align-items:flex-start;flex-direction:column;gap:5px;padding:11px}.league-fixture-dialog__actions{position:sticky;bottom:-20px;padding:12px 0 0;background:var(--surface-1)}.league-fixture-dialog__actions .org-button{flex:1;justify-content:center;padding-inline:8px;font-size:12px}}
</style>
