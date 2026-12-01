<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  formatPackageDuration,
  formatPackageLimit,
  formatPackagePrice,
  packageMultipleDevicesAvailability,
  replaceCueArenaBrand,
} from '../../utils/organizerPackages.js';

const props = defineProps({
  packageItem: { type: Object, required: true },
  groupLabel: { type: String, required: true },
  disabled: { type: Boolean, default: false },
});

const emit = defineEmits(['request']);

const { t, locale } = useI18n();
const numberLocale = computed(() => (locale.value === 'ar' ? 'ar' : 'en'));
const name = computed(() => replaceCueArenaBrand(props.packageItem.name));
const price = computed(() => formatPackagePrice(props.packageItem, numberLocale.value));
const duration = computed(() => formatPackageDuration(props.packageItem, t, numberLocale.value));
const description = computed(() => typeof props.packageItem.description === 'string' && props.packageItem.description.trim()
  ? replaceCueArenaBrand(props.packageItem.description)
  : t('upgrade.noDescription'));
const competitionLimit = computed(() => formatPackageLimit(
  props.packageItem.number_of_competitions,
  numberLocale.value,
  t('upgrade.notSpecified'),
));
const playerLimit = computed(() => formatPackageLimit(
  props.packageItem.max_players_per_competition,
  numberLocale.value,
  t('upgrade.notSpecified'),
));
const multipleDevicesAvailability = computed(() => packageMultipleDevicesAvailability(props.packageItem));
</script>

<template>
  <article class="ua-card">
    <header class="ua-card__header">
      <p class="ua-card__group" dir="auto">
        <svg aria-hidden="true"><use href="#org-seed-crown" /></svg>
        <span>{{ groupLabel }}</span>
      </p>
      <span v-if="packageItem.is_trial" class="ua-card__trial">{{ t('upgrade.freeTrial') }}</span>
    </header>

    <h3 class="ua-card__name" dir="auto">{{ name }}</h3>
    <p class="ua-card__identifier">{{ t('upgrade.packageId', { id: packageItem.id }) }}</p>
    <p class="ua-card__description" dir="auto">{{ description }}</p>

    <div class="ua-card__price-block">
      <div class="ua-card__price-copy">
        <span class="ua-card__price-label">{{ t('upgrade.price') }}</span>
        <div class="ua-card__price-line">
          <strong>{{ price || t('upgrade.notSpecified') }}</strong>
          <span v-if="packageItem.currency" class="ua-card__currency">{{ packageItem.currency }}</span>
        </div>
      </div>
      <span class="ua-card__price-icon" aria-hidden="true">
        <svg><use href="#org-coin" /></svg>
      </span>
    </div>

    <dl class="ua-card__details">
      <div class="ua-card__detail ua-card__detail--duration">
        <dt>
          <svg class="ua-icon" aria-hidden="true"><use href="#org-calendar" /></svg>
          <span>{{ t('upgrade.term') }}</span>
        </dt>
        <dd dir="auto">{{ duration }}</dd>
      </div>
      <div class="ua-card__detail">
        <dt>
          <svg class="ua-icon" aria-hidden="true"><use href="#i-trophy" /></svg>
          <span>{{ t('upgrade.competitionAllowance') }}</span>
        </dt>
        <dd>
          <strong>{{ competitionLimit }}</strong>
        </dd>
        <small>{{ t('upgrade.competitionAllowanceNote') }}</small>
      </div>
      <div class="ua-card__detail">
        <dt>
          <svg class="ua-icon" aria-hidden="true"><use href="#h-users" /></svg>
          <span>{{ t('upgrade.maxPlayersPerCompetition') }}</span>
        </dt>
        <dd>
          <strong>{{ playerLimit }}</strong>
        </dd>
      </div>
      <div class="ua-card__detail ua-card__detail--feature">
        <dt>{{ t('upgrade.multipleDevices') }}</dt>
        <dd :aria-label="t(`upgrade.multipleDevicesStatus.${multipleDevicesAvailability}`)">
          <svg
            class="ua-feature-icon"
            :class="{ 'is-included': multipleDevicesAvailability === 'included' }"
            aria-hidden="true"
          >
            <use :href="multipleDevicesAvailability === 'included' ? '#org-check-circle' : '#org-x-circle'" />
          </svg>
        </dd>
      </div>
    </dl>

    <button class="ua-card__action" type="button" :disabled="disabled" @click="emit('request', packageItem)">
      {{ t('upgrade.requestPackage') }}
    </button>
  </article>
</template>

<style scoped>
.ua-icon {
  box-sizing: content-box;
  width: 16px;
  height: 16px;
  flex: 0 0 16px;
  border-radius: 9px;
  padding: 6px;
  background: var(--accent-subtle);
  fill: none;
  color: var(--accent-text);
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.ua-card {
  position: relative;
  display: flex;
  min-width: 0;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: 22px 22px 20px;
  background: linear-gradient(180deg, color-mix(in srgb, var(--accent-primary) 4%, var(--surface-1)), var(--surface-1) 150px);
  box-shadow: var(--shadow-sm);
  transition: border-color 180ms ease, box-shadow 180ms ease;
}

.ua-card::before {
  position: absolute;
  inset: 0 0 auto;
  height: 3px;
  background: var(--accent-primary);
  content: '';
}

.ua-card:hover {
  border-color: color-mix(in srgb, var(--accent-primary) 45%, var(--border-subtle));
  box-shadow: var(--shadow-md);
}

.ua-card__header {
  display: flex;
  min-height: 30px;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.ua-card__group,
.ua-card__name,
.ua-card__description {
  margin: 0;
}

.ua-card__group {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 7px;
  border: 1px solid color-mix(in srgb, var(--accent-primary) 15%, var(--border-subtle));
  border-radius: 999px;
  padding: 5px 9px 5px 7px;
  background: color-mix(in srgb, var(--accent-primary) 5%, var(--surface-1));
  overflow: hidden;
  color: var(--accent-text);
  font-size: 11px;
  font-weight: 700;
  line-height: 1.35;
  text-overflow: ellipsis;
}

.ua-card__group svg {
  width: 15px;
  height: 15px;
  flex: 0 0 15px;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.7;
}

.ua-card__group span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.ua-card__trial {
  flex: 0 0 auto;
  border: 1px solid var(--success-border);
  border-radius: 999px;
  padding: 5px 9px;
  background: var(--success-soft);
  color: var(--success);
  font-size: 10px;
  font-weight: 750;
  line-height: 1.35;
}

.ua-card__name {
  margin-block-start: 17px;
  color: var(--text-primary);
  font-size: 24px;
  font-weight: 800;
  letter-spacing: -.035em;
  line-height: 1.18;
  overflow-wrap: anywhere;
}

.ua-card__description {
  min-height: 42px;
  margin-block-start: 7px;
  color: var(--text-secondary);
  font-size: 13px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.ua-card__price-block {
  display: flex;
  min-height: 85px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-block: 20px 4px;
  border: 1px solid color-mix(in srgb, var(--accent-primary) 18%, var(--border-subtle));
  border-radius: 13px;
  padding: 14px 15px;
  background: color-mix(in srgb, var(--accent-primary) 6%, var(--surface-1));
}

.ua-card__price-copy {
  display: grid;
  min-width: 0;
  gap: 5px;
}

.ua-card__price-label {
  color: var(--text-secondary);
  font-size: 10px;
  font-weight: 750;
  letter-spacing: .04em;
  text-transform: uppercase;
}

.ua-card__price-line {
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.ua-card__price-line strong {
  color: var(--accent-text);
  font-size: 31px;
  font-weight: 800;
  letter-spacing: -.045em;
  line-height: 1.1;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}

.ua-card__currency {
  color: var(--text-secondary);
  font-size: 10px;
  font-weight: 700;
}

.ua-card__price-icon {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--accent-primary) 15%, transparent);
  border-radius: 12px;
  background: color-mix(in srgb, var(--accent-primary) 9%, var(--surface-1));
  color: var(--accent-text);
}

.ua-card__price-icon svg {
  width: 21px;
  height: 21px;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.7;
}

.ua-card__details {
  display: grid;
  gap: 0;
  margin: 0;
}

.ua-card__detail {
  display: grid;
  grid-template-columns: minmax(0, 1fr) max-content;
  align-items: start;
  column-gap: 12px;
  row-gap: 5px;
  border-block-end: 1px solid var(--border-subtle);
  padding-block: 11px;
}

.ua-card__detail dt {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 8px;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 650;
  line-height: 1.45;
}

.ua-card__detail dd {
  display: flex;
  width: max-content;
  max-width: 100%;
  flex-wrap: wrap;
  justify-content: flex-end;
  justify-self: end;
  gap: 4px;
  margin: 0;
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 750;
  line-height: 1.45;
  text-align: end;
  font-variant-numeric: tabular-nums;
}

.ua-card__detail dd span {
  color: var(--text-secondary);
  font-size: 10px;
  font-weight: 600;
}

.ua-card__detail small {
  grid-column: 1 / -1;
  padding-inline-start: 40px;
  color: var(--text-muted);
  font-size: 10px;
  line-height: 1.45;
}

.ua-card__detail--duration dd {
  max-width: none;
  flex-wrap: nowrap;
  white-space: nowrap;
}

.ua-feature-icon {
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  fill: none;
  color: var(--text-muted);
  stroke: currentColor;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.ua-feature-icon.is-included {
  color: var(--success);
}

.ua-card__identifier { margin: 4px 0 0; color: var(--text-muted); font-size: 11px; }

.ua-card__action {
  display: flex;
  width: 100%;
  min-height: 43px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-block-start: auto;
  border: 1px solid var(--border-subtle);
  border-radius: 10px;
  padding: 9px 12px;
  background: var(--surface-2);
  color: var(--text-secondary);
  font: inherit;
  font-size: 11px;
  font-weight: 750;
  cursor: pointer;
  background: var(--accent-primary);
  color: var(--on-accent);
}

.ua-card__action:hover:not(:disabled) { background: var(--accent-hover); }
.ua-card__action:focus-visible { outline: 3px solid var(--focus-ring); outline-offset: 2px; }
.ua-card__action:disabled { cursor: not-allowed; opacity: .55; }

.ua-card__action svg {
  width: 15px;
  height: 15px;
  flex: 0 0 15px;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.8;
}

@media (max-width: 640px) {
  .ua-card { padding: 20px 18px 18px; }
  .ua-card__price-line strong { font-size: 27px; }
}

@media (prefers-reduced-motion: reduce) {
  .ua-card { transition: none; }
}
</style>
