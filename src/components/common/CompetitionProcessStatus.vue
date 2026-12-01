<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { competitionProcessStatusKey } from '../../constants/competitionProcessStatus';

const props = defineProps({
  status: { type: String, default: '' },
});

const { t } = useI18n();
const labelKey = computed(() => competitionProcessStatusKey(props.status));
const label = computed(() => labelKey.value ? t(`competitionProcessStatus.${labelKey.value}`) : '');
</script>

<template>
  <span
    v-if="labelKey"
    class="competition-process-status"
    :class="`is-${labelKey}`"
    role="status"
  >
    <span class="competition-process-status__dot" aria-hidden="true" />
    {{ label }}
  </span>
</template>

<style scoped>
.competition-process-status {
  min-height: 22px;
  width: fit-content;
  max-width: 100%;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid color-mix(in srgb, var(--status-tone, var(--accent-text)) 28%, var(--border-subtle));
  border-radius: 999px;
  padding: 3px 8px;
  background: color-mix(in srgb, var(--status-tone, var(--accent-text)) 8%, var(--surface-1));
  color: var(--status-tone, var(--text-secondary));
  font-size: 9px;
  font-weight: 750;
  line-height: 1.2;
  white-space: nowrap;
}
.competition-process-status__dot { width: 6px; height: 6px; flex: 0 0 6px; border-radius: 50%; background: currentColor; }
.competition-process-status.is-registrationPhase { --status-tone: var(--accent-text); }
.competition-process-status.is-matchesGenerated { --status-tone: var(--success, #2f9f68); }
.competition-process-status.is-inProgress { --status-tone: var(--success, #32885e); }
.competition-process-status.is-completed { --status-tone: var(--text-muted); }
.competition-process-status.is-cancelled { --status-tone: var(--danger, #a33131); }
</style>
