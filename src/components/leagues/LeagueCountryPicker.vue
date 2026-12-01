<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

let pickerSequence = 0;

const props = defineProps({
  modelValue: { type: String, default: '' },
  countries: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  hasError: { type: Boolean, default: false },
  label: { type: String, required: true },
  allLabel: { type: String, required: true },
  searchPlaceholder: { type: String, required: true },
  loadingLabel: { type: String, required: true },
  errorLabel: { type: String, required: true },
  retryLabel: { type: String, required: true },
  noResultsLabel: { type: String, required: true },
  countLabel: { type: String, required: true },
});

const emit = defineEmits(['update:modelValue', 'retry']);
const { locale } = useI18n();
const root = ref(null);
const trigger = ref(null);
const searchInput = ref(null);
const optionsList = ref(null);
const isOpen = ref(false);
const opensUp = ref(false);
const query = ref('');
const activeIndex = ref(0);
const listId = `league-country-options-${++pickerSequence}`;
const allOptionId = `${listId}-all`;
const selectedCountry = computed(() => props.countries.find((item) => item.iso2 === props.modelValue));
const normalizedQuery = computed(() => normalize(query.value.trim()));
const localizedRegionNames = computed(() => {
  if (typeof Intl.DisplayNames !== 'function') return null;
  try {
    return new Intl.DisplayNames([locale.value], { type: 'region' });
  } catch {
    return null;
  }
});
const filteredCountries = computed(() => {
  if (!normalizedQuery.value) return props.countries;
  return props.countries.filter((item) => normalize(`${item.name} ${countryName(item)} ${item.iso2} ${item.iso3}`).includes(normalizedQuery.value));
});
const activeOptionId = computed(() => {
  if (activeIndex.value === 0) return allOptionId;
  const item = filteredCountries.value[activeIndex.value - 1];
  return item ? `${listId}-${item.iso2}` : undefined;
});

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
}

function countryName(item) {
  if (locale.value === 'en' || !localizedRegionNames.value) return item.name;
  return localizedRegionNames.value.of(item.iso2) || item.name;
}

function closePicker(returnFocus = false) {
  isOpen.value = false;
  query.value = '';
  activeIndex.value = 0;
  if (returnFocus) nextTick(() => trigger.value?.focus());
}

function togglePicker() {
  if (isOpen.value) {
    closePicker();
    return;
  }
  isOpen.value = true;
}

function chooseAll() {
  emit('update:modelValue', '');
  closePicker(true);
}

function chooseCountry(item) {
  emit('update:modelValue', item.iso2);
  closePicker(true);
}

function selectActiveOption() {
  if (activeIndex.value === 0) {
    chooseAll();
    return;
  }
  const item = filteredCountries.value[activeIndex.value - 1];
  if (item) chooseCountry(item);
}

function onTriggerKeydown(event) {
  if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
    event.preventDefault();
    isOpen.value = true;
  }
}

function onSearchKeydown(event) {
  const lastIndex = filteredCountries.value.length;
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    activeIndex.value = Math.min(activeIndex.value + 1, lastIndex);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    activeIndex.value = Math.max(activeIndex.value - 1, 0);
  } else if (event.key === 'Enter') {
    event.preventDefault();
    if (normalizedQuery.value) {
      const item = filteredCountries.value[Math.max(activeIndex.value - 1, 0)];
      if (item) chooseCountry(item);
    } else {
      selectActiveOption();
    }
  } else if (event.key === 'Escape') {
    event.preventDefault();
    closePicker(true);
  }
}

function onOutsidePointer(event) {
  if (!root.value?.contains(event.target)) closePicker();
}

function onFocusout() {
  nextTick(() => {
    if (isOpen.value && !root.value?.contains(document.activeElement)) closePicker();
  });
}

function updatePlacement() {
  const bounds = trigger.value?.getBoundingClientRect();
  if (!bounds) return;
  const below = window.innerHeight - bounds.bottom;
  opensUp.value = below < 350 && bounds.top > below;
}

watch(query, () => { activeIndex.value = filteredCountries.value.length ? 1 : 0; });
watch(activeIndex, async () => {
  await nextTick();
  const id = activeOptionId.value;
  const option = id ? optionsList.value?.querySelector(`#${CSS.escape(id)}`) : null;
  option?.scrollIntoView({ block: 'nearest' });
});
watch(isOpen, async (open) => {
  if (!open) return;
  query.value = '';
  const selectedIndex = filteredCountries.value.findIndex((item) => item.iso2 === props.modelValue);
  activeIndex.value = selectedIndex < 0 ? 0 : selectedIndex + 1;
  await nextTick();
  updatePlacement();
  searchInput.value?.focus();
});

onMounted(() => document.addEventListener('pointerdown', onOutsidePointer));
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutsidePointer));
</script>

<template>
  <div ref="root" class="lg-country-picker" :class="{ 'is-open': isOpen, 'opens-up': opensUp }" @focusout="onFocusout">
    <button
      ref="trigger"
      class="lg-country-picker__trigger"
      type="button"
      :aria-label="label"
      :aria-haspopup="'listbox'"
      :aria-expanded="isOpen"
      :aria-controls="listId"
      @click="togglePicker"
      @keydown="onTriggerKeydown"
    >
      <span v-if="selectedCountry?.flagEmoji" class="lg-country-picker__flag" aria-hidden="true">{{ selectedCountry.flagEmoji }}</span>
      <svg v-else class="lg-country-picker__globe" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.2"/><path d="M2.8 10h14.4M10 2.8a11 11 0 0 1 0 14.4M10 2.8a11 11 0 0 0 0 14.4"/></svg>
      <span class="lg-country-picker__value" dir="auto">{{ selectedCountry ? countryName(selectedCountry) : allLabel }}</span>
      <svg class="lg-country-picker__chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5"/></svg>
    </button>

    <div v-if="isOpen" class="lg-country-picker__panel">
      <div class="lg-country-picker__search">
        <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.7"/><path d="m13 13 4 4"/></svg>
        <input
          ref="searchInput"
          v-model="query"
          type="search"
          role="combobox"
          dir="auto"
          aria-autocomplete="list"
          :aria-label="searchPlaceholder"
          :aria-expanded="true"
          :aria-controls="listId"
          :aria-activedescendant="activeOptionId"
          :placeholder="searchPlaceholder"
          autocomplete="off"
          @keydown="onSearchKeydown"
        >
      </div>

      <ul :id="listId" ref="optionsList" class="lg-country-picker__options" role="listbox" :aria-label="label">
        <li :id="allOptionId" role="option" :aria-selected="!modelValue" :class="{ 'is-active': activeIndex === 0, 'is-selected': !modelValue }" @mouseenter="activeIndex = 0" @mousedown.prevent @click="chooseAll">
          <span class="lg-country-picker__option-flag" aria-hidden="true"><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.2"/><path d="M2.8 10h14.4M10 2.8a11 11 0 0 1 0 14.4M10 2.8a11 11 0 0 0 0-14.4"/></svg></span>
          <span class="lg-country-picker__option-name" dir="auto">{{ allLabel }}</span>
          <svg v-if="!modelValue" class="lg-country-picker__check" viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-8"/></svg>
        </li>
        <li
          v-for="(item, index) in filteredCountries"
          :id="`${listId}-${item.iso2}`"
          :key="item.iso2"
          role="option"
          :aria-selected="item.iso2 === modelValue"
          :class="{ 'is-active': index + 1 === activeIndex, 'is-selected': item.iso2 === modelValue }"
          @mouseenter="activeIndex = index + 1"
          @mousedown.prevent
          @click="chooseCountry(item)"
        >
          <span class="lg-country-picker__option-flag" aria-hidden="true">{{ item.flagEmoji }}</span>
          <span class="lg-country-picker__option-name" dir="auto">{{ countryName(item) }}</span>
          <span class="lg-country-picker__code" dir="ltr">{{ item.iso2 }}</span>
          <svg v-if="item.iso2 === modelValue" class="lg-country-picker__check" viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-8"/></svg>
        </li>
        <li v-if="loading" class="lg-country-picker__message" role="status">{{ loadingLabel }}</li>
        <li v-else-if="hasError" class="lg-country-picker__message lg-country-picker__message--error" role="alert">
          <span>{{ errorLabel }}</span>
          <button type="button" @click="emit('retry')">{{ retryLabel }}</button>
        </li>
        <li v-else-if="!filteredCountries.length" class="lg-country-picker__message" role="presentation">{{ noResultsLabel }}</li>
      </ul>

      <div v-if="!loading && !hasError" class="lg-country-picker__footer">
        <span>{{ filteredCountries.length }} / {{ countries.length }} {{ countLabel }}</span>
        <span class="lg-country-picker__keys" aria-hidden="true">↑ ↓ <b>Enter</b></span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.lg-country-picker { position: relative; z-index: 1; width: 100%; height: 100%; color: var(--text-primary); }
.lg-country-picker.is-open { z-index: 60; }
.lg-country-picker__trigger { width: 100%; height: 100%; min-width: 0; display: flex; align-items: center; gap: 8px; border: 0; border-radius: 6px; padding: 11px 18px 0 0; background: transparent; color: var(--text-primary); font: inherit; text-align: start; cursor: pointer; }
.lg-country-picker__trigger:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: -2px; }
.lg-country-picker__flag { flex: 0 0 auto; font-size: 15px; line-height: 1; }
.lg-country-picker__globe { width: 15px; height: 15px; flex: 0 0 15px; fill: none; stroke: var(--accent-text); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.lg-country-picker__value { min-width: 0; flex: 1; overflow: hidden; color: var(--text-primary); font-size: 11px; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
.lg-country-picker__chevron { position: absolute; inset-inline-end: 0; bottom: 5px; width: 13px; height: 13px; fill: none; stroke: var(--accent-text); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; transition: transform .16s ease; }
.lg-country-picker.is-open .lg-country-picker__chevron { transform: rotate(180deg); }
.lg-country-picker__panel { position: absolute; z-index: 80; inset-inline-start: 0; inset-block-start: calc(100% + 9px); width: max(100%, 286px); max-width: min(360px, calc(100vw - 32px)); overflow: hidden; border: 1px solid color-mix(in srgb, var(--border-strong) 78%, var(--accent-border)); border-radius: 13px; padding: 9px; background: var(--surface-1); box-shadow: 0 17px 42px rgba(20, 14, 10, .22), 0 3px 10px rgba(20, 14, 10, .1); animation: lg-country-panel-in .14s ease-out; }
.lg-country-picker.opens-up .lg-country-picker__panel { inset-block-start: auto; inset-block-end: calc(100% + 9px); }
.lg-country-picker__search { height: 40px; display: flex; align-items: center; gap: 9px; border: 1px solid var(--border-subtle); border-radius: 9px; padding-inline: 11px; color: var(--text-secondary); background: var(--surface-2); transition: border-color .15s ease, box-shadow .15s ease; }
.lg-country-picker__search:focus-within { border-color: var(--accent-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--focus-ring) 19%, transparent); }
.lg-country-picker__search svg { width: 16px; height: 16px; flex: 0 0 16px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; }
.lg-country-picker__search input { width: 100%; min-width: 0; height: 100%; border: 0 !important; outline: 0 !important; padding: 0 !important; color: var(--text-primary) !important; background: transparent !important; box-shadow: none !important; font: inherit !important; font-size: 12px !important; text-align: start; }
.lg-country-picker__search input::placeholder { color: var(--text-muted); opacity: .9; }
.lg-country-picker__options { max-height: 258px; overflow: auto; margin: 7px 0 0; padding: 2px; list-style: none; overscroll-behavior: contain; scrollbar-color: var(--border-strong) transparent; scrollbar-width: thin; }
.lg-country-picker__options li[role="option"] { min-height: 39px; display: flex; align-items: center; gap: 10px; border-radius: 8px; padding: 6px 9px; color: var(--text-primary); cursor: pointer; transition: background-color .12s ease, color .12s ease; }
.lg-country-picker__options li[role="option"].is-active { background: color-mix(in srgb, var(--accent-primary) 10%, var(--surface-2)); }
.lg-country-picker__options li[role="option"].is-selected { color: var(--accent-text); }
.lg-country-picker__option-flag { width: 22px; height: 18px; flex: 0 0 22px; display: grid; place-items: center; font-size: 15px; line-height: 1; }
.lg-country-picker__option-flag svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
.lg-country-picker__option-name { min-width: 0; flex: 1; overflow: hidden; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.lg-country-picker__code { color: var(--text-muted); font-size: 9px; font-weight: 750; letter-spacing: .05em; }
.lg-country-picker__check { width: 15px; height: 15px; flex: 0 0 15px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.lg-country-picker__message { display: grid; justify-items: center; gap: 8px; padding: 18px 10px; color: var(--text-secondary); font-size: 11px; text-align: center; }
.lg-country-picker__message--error button { border: 1px solid var(--accent-border); border-radius: 7px; padding: 6px 10px; background: color-mix(in srgb, var(--accent-primary) 8%, var(--surface-1)); color: var(--accent-text); cursor: pointer; font: inherit; font-weight: 700; }
.lg-country-picker__message--error button:hover { background: color-mix(in srgb, var(--accent-primary) 14%, var(--surface-1)); }
.lg-country-picker__message--error button:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.lg-country-picker__footer { min-height: 28px; display: flex; align-items: center; gap: 6px; border-top: 1px solid var(--border-subtle); margin-top: 5px; padding: 7px 4px 0; color: var(--text-muted); font-size: 9px; }
.lg-country-picker__keys { margin-inline-start: auto; white-space: nowrap; }
.lg-country-picker__keys b { color: var(--text-secondary); }
@keyframes lg-country-panel-in { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { .lg-country-picker__panel { animation: none; } }
@media (max-width: 680px) {
  .lg-country-picker__panel { width: 100%; max-width: 100%; }
  .lg-country-picker__options { max-height: min(258px, 34dvh); }
}
[dir="rtl"] .lg-country-picker__panel { inset-inline-start: auto; inset-inline-end: 0; }
</style>
