<script setup>
import { useI18n } from 'vue-i18n';

const props = defineProps({
  ariaLabel: { type: String, required: true },
  showValues: { type: Boolean, default: true },
});

const { n, t } = useI18n();

const stats = [
  { value: 120, label: 'leagues.stats.active', icon: 'i-trophy' },
  { value: 12450, label: 'leagues.stats.playersTeams', icon: 'h-users' },
  { value: 42, label: 'leagues.stats.countries', icon: 'h-globe' },
  { value: 680, label: 'leagues.stats.events', icon: 'i-calendar' },
];
</script>

<template>
  <section class="community-stats app-container" :aria-label="props.ariaLabel">
    <div class="community-stats__track">
      <article v-for="stat in stats" :key="stat.label">
        <svg class="community-stats__icon" aria-hidden="true"><use :href="`#${stat.icon}`" /></svg>
        <span>
          <strong>{{ props.showValues ? n(stat.value) : '—' }}</strong>
          <small>{{ t(stat.label) }}</small>
        </span>
      </article>
    </div>
  </section>
</template>

<style>
.community-stats {
  height: 64px;
  position: absolute;
  z-index: 2;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  border-top: 1px solid var(--border-subtle);
}

.community-stats__track {
  width: min(820px, 100%);
  height: 100%;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  align-items: center;
}

.community-stats article {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 14px;
  border-inline-end: 1px solid var(--border-subtle);
  padding-inline: 15px 28px;
}

.community-stats article:first-child { padding-inline-start: 0; }
.community-stats article:last-child { border-inline-end: 0; }

html[data-theme="light"] .community-stats article:not(:last-child) {
  border-inline-end-color: color-mix(in srgb, var(--accent-500) 28%, var(--border-subtle));
}

.community-stats__icon {
  width: 27px;
  height: 27px;
  flex: 0 0 27px;
  fill: none;
  stroke: var(--color-accent);
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.community-stats article > span { min-width: 0; display: grid; }
.community-stats strong { color: var(--text-primary); font-size: 18px; font-weight: 850; font-variant-numeric: tabular-nums; line-height: 1.1; }
.community-stats small { margin-top: 2px; color: var(--text-secondary); font-size: 10px; white-space: nowrap; }

@media (max-width: 980px) {
  .community-stats__track { width: 100%; }
}

@media (max-width: 680px) {
  .community-stats { height: 68px; overflow-x: auto; }
  .community-stats__track { width: 720px; height: 68px; }
}
</style>
