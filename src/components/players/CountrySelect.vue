<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { DEFAULT_REGION } from '../../constants/defaultRegion.js';

let nextPickerId = 0;

const props = defineProps({
  modelValue: { type: String, default: '' },
  countries: { type: Array, default: () => [] },
  valueKey: { type: String, default: 'iso2' },
  allValue: { type: String, default: '' },
  allLabel: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  invalid: { type: Boolean, default: false },
  id: { type: String, default: '' },
  placeholder: { type: String, default: 'Select country' },
  searchPlaceholder: { type: String, default: 'Search countries…' },
  noResultsLabel: { type: String, default: 'No countries found.' },
  countLabel: { type: String, default: 'countries' },
});

const emit = defineEmits(['update:modelValue']);
const { locale } = useI18n();
const root = ref(null);
const trigger = ref(null);
const searchInput = ref(null);
const optionsList = ref(null);
const isOpen = ref(false);
const query = ref('');
const activeIndex = ref(0);
const listId = `country-options-${++nextPickerId}`;
const searchId = `${listId}-search`;
const allOptionId = `${listId}-all`;
const allOptionOffset = computed(() => props.allLabel ? 1 : 0);
const selectedCountry = computed(() => props.allLabel && props.modelValue === props.allValue
  ? undefined
  : props.countries.find((country) => country[props.valueKey] === props.modelValue));
const filteredCountries = computed(() => {
  const value = normalize(query.value.trim());
  if (!value) return props.countries;
  return props.countries.filter((country) => normalize(`${country.name} ${countryName(country)} ${country.iso2} ${country.iso3}`).includes(value));
});
const optionCount = computed(() => filteredCountries.value.length + allOptionOffset.value);
const activeOptionId = computed(() => {
  if (props.allLabel && activeIndex.value === 0) return allOptionId;
  const country = filteredCountries.value[activeIndex.value - allOptionOffset.value];
  return country ? `${listId}-${country.iso2}` : undefined;
});

function countryName(country) {
  if (!country) return '';
  if (country.iso2 === DEFAULT_REGION.countryCode && locale.value === 'ar') return DEFAULT_REGION.countryNameAr;
  return country.name || '';
}

function countryFlag(country) {
  if (!country) return '';
  return country.flagEmoji || (country.iso2 === DEFAULT_REGION.countryCode ? DEFAULT_REGION.flagEmoji : '');
}

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
}

function openDropdown() {
  if (props.disabled || isOpen.value) return;
  isOpen.value = true;
}

function closeDropdown(returnFocus = false) {
  isOpen.value = false;
  query.value = '';
  activeIndex.value = 0;
  if (returnFocus) nextTick(() => trigger.value?.focus());
}

function toggleDropdown() {
  if (isOpen.value) closeDropdown();
  else openDropdown();
}

function selectCountry(country) {
  emit('update:modelValue', country[props.valueKey]);
  closeDropdown(true);
}

function selectOption(index) {
  if (props.allLabel && index === 0) {
    emit('update:modelValue', props.allValue);
    closeDropdown(true);
    return;
  }

  const country = filteredCountries.value[index - allOptionOffset.value];
  if (country) selectCountry(country);
}

function onTriggerKeydown(event) {
  if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
    event.preventDefault();
    openDropdown();
  }
}

function onSearchKeydown(event) {
  const lastIndex = optionCount.value - 1;
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    activeIndex.value = lastIndex < 0 ? 0 : Math.min(activeIndex.value + 1, lastIndex);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    activeIndex.value = Math.max(activeIndex.value - 1, 0);
  } else if (event.key === 'Home' && lastIndex >= 0) {
    event.preventDefault();
    activeIndex.value = 0;
  } else if (event.key === 'End' && lastIndex >= 0) {
    event.preventDefault();
    activeIndex.value = lastIndex;
  } else if (event.key === 'Enter' && activeIndex.value <= lastIndex) {
    event.preventDefault();
    selectOption(activeIndex.value);
  } else if (event.key === 'Escape') {
    event.preventDefault();
    closeDropdown(true);
  } else if (event.key === 'Tab') {
    closeDropdown();
  }
}

function onOutsidePointer(event) {
  if (!root.value?.contains(event.target)) closeDropdown();
}

watch(query, () => { activeIndex.value = filteredCountries.value.length ? allOptionOffset.value : 0; });
watch(activeIndex, async () => {
  await nextTick();
  const activeOption = activeOptionId.value && optionsList.value?.querySelector(`#${CSS.escape(activeOptionId.value)}`);
  activeOption?.scrollIntoView({ block: 'nearest' });
});
watch(isOpen, async (open) => {
  if (!open) return;
  query.value = '';
  const selectedIndex = props.allLabel && props.modelValue === props.allValue
    ? 0
    : filteredCountries.value.findIndex((country) => country[props.valueKey] === props.modelValue) + allOptionOffset.value;
  activeIndex.value = selectedIndex >= allOptionOffset.value ? selectedIndex : 0;
  await nextTick();
  searchInput.value?.focus();
});

onMounted(() => document.addEventListener('pointerdown', onOutsidePointer));
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutsidePointer));
</script>

<template>
  <div ref="root" class="country-picker" :class="{ 'is-open': isOpen, 'is-invalid': invalid, 'is-disabled': disabled }">
    <button
      :id="id || undefined"
      ref="trigger"
      class="country-picker__trigger"
      type="button"
      :disabled="disabled"
      :aria-haspopup="'listbox'"
      :aria-expanded="isOpen"
      :aria-controls="listId"
      :aria-invalid="invalid ? 'true' : undefined"
      @click="toggleDropdown"
      @keydown="onTriggerKeydown"
    >
      <span class="country-picker__flag" aria-hidden="true">{{ countryFlag(selectedCountry) }}</span>
      <span class="country-picker__value" :class="{ 'is-placeholder': !selectedCountry }" dir="auto">{{ selectedCountry ? countryName(selectedCountry) : allLabel && modelValue === allValue ? allLabel : placeholder }}</span>
      <svg class="country-picker__chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" /></svg>
    </button>

    <div v-if="isOpen" class="country-picker__panel">
      <div class="country-picker__search">
        <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.7"/><path d="m13 13 4 4"/></svg>
        <input
          :id="searchId"
          ref="searchInput"
          v-model="query"
          role="combobox"
          dir="ltr"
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
      <ul :id="listId" ref="optionsList" class="country-picker__options" role="listbox" :aria-label="placeholder">
        <li v-if="allLabel" :id="allOptionId" role="option" :aria-selected="modelValue === allValue" :class="{ 'is-active': activeIndex === 0, 'is-selected': modelValue === allValue }" @mouseenter="activeIndex = 0" @mousedown.prevent @click="selectOption(0)">
          <span class="country-picker__option-flag" aria-hidden="true"></span>
          <span class="country-picker__option-name" dir="auto">{{ allLabel }}</span>
          <span class="country-picker__code"></span>
          <svg v-if="modelValue === allValue" class="country-picker__check" viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-8" /></svg>
        </li>
        <li v-for="(country, index) in filteredCountries" :id="`${listId}-${country.iso2}`" :key="country.iso2" role="option" :aria-selected="country[ valueKey ] === modelValue" :class="{ 'is-active': index + allOptionOffset === activeIndex, 'is-selected': country[ valueKey ] === modelValue }" @mouseenter="activeIndex = index + allOptionOffset" @mousedown.prevent @click="selectCountry(country)">
          <span class="country-picker__option-flag" aria-hidden="true">{{ countryFlag(country) }}</span>
          <span class="country-picker__option-name" dir="auto">{{ countryName(country) }}</span>
          <span class="country-picker__code" dir="ltr">{{ country.iso2 }}</span>
          <svg v-if="country[ valueKey ] === modelValue" class="country-picker__check" viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-8" /></svg>
        </li>
        <li v-if="!filteredCountries.length" class="country-picker__empty" role="presentation">{{ noResultsLabel }}</li>
      </ul>
      <div class="country-picker__footer"><span>{{ filteredCountries.length }} / {{ countries.length }} {{ countLabel }}</span><span class="country-picker__keys">↑ ↓ <b>Enter</b></span></div>
    </div>
  </div>
</template>

<style scoped>
.country-picker { position: relative; min-width: 0; width: 100%; color: var(--text-primary); }
.country-picker__trigger { width: 100%; min-width: 0; height: 37px; display: flex; align-items: center; gap: 10px; border: 1px solid var(--border-strong); border-radius: 6px; padding: 0 12px; color: var(--text-primary); background: var(--surface-1); font: inherit; text-align: start; cursor: pointer; transition: border-color .16s ease, box-shadow .16s ease, background-color .16s ease; }
.country-picker__trigger:hover, .country-picker.is-open .country-picker__trigger { border-color: var(--accent-primary); background: var(--surface-2); }
.country-picker--filter .country-picker__trigger { height: 25px; border: 0; border-radius: 0; padding: 0; background: transparent; gap: 0; }
.country-picker--filter .country-picker__trigger:hover, .country-picker--filter.is-open .country-picker__trigger { border-color: transparent; background: transparent; }
.country-picker--filter .country-picker__trigger:focus-visible { box-shadow: none; }
.country-picker--filter .country-picker__flag { display: none; }
.country-picker--filter .country-picker__value { color: var(--text-primary); font-size: 11px; font-weight: 600; }
.country-picker--filter .country-picker__chevron { width: 13px; height: 13px; color: var(--text-secondary); }
.country-picker__trigger:focus-visible { outline: 0; border-color: var(--accent-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-primary) 22%, transparent); }
.country-picker.is-invalid .country-picker__trigger { border-color: #a8322a; }
.country-picker.is-disabled .country-picker__trigger { opacity: .65; cursor: wait; }
.country-picker__flag { width: 23px; flex: 0 0 23px; font-size: 17px; line-height: 1; }
.country-picker__value { min-width: 0; flex: 1; overflow: hidden; color: var(--text-primary); text-overflow: ellipsis; white-space: nowrap; font-size: 13px; font-weight: 400; }
.country-picker__value.is-placeholder { color: var(--text-secondary); }
.country-picker__chevron { width: 15px; height: 15px; flex: 0 0 15px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; transition: transform .16s ease; }
.country-picker.is-open .country-picker__chevron { transform: rotate(180deg); }
.country-picker__panel { position: absolute; z-index: 50; inset-inline: 0; inset-block-start: calc(100% + 7px); overflow: hidden; border: 1px solid color-mix(in srgb, var(--border-strong) 78%, var(--accent-border)); border-radius: 12px; padding: 9px; background: var(--surface-1); box-shadow: 0 16px 42px rgba(20, 14, 10, .22), 0 3px 10px rgba(20, 14, 10, .1); animation: country-panel-in .14s ease-out; }
.country-picker__search { height: 38px; display: flex; align-items: center; gap: 8px; border: 1px solid var(--border-subtle); border-radius: 8px; padding-inline: 10px; color: var(--text-secondary); background: var(--surface-2); }
.country-picker__search:focus-within { border-color: var(--accent-primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent-primary) 17%, transparent); }
.country-picker__search svg { width: 16px; height: 16px; flex: 0 0 16px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; }
.country-picker__search input { width: 100%; min-width: 0; height: 100%; border: 0 !important; outline: 0 !important; padding: 0 !important; color: var(--text-primary) !important; background: transparent !important; box-shadow: none !important; font: inherit !important; font-size: 12px !important; text-align: left; }
.country-picker__search input::placeholder { color: var(--text-secondary); opacity: .8; }
.country-picker__options { max-height: 224px; overflow: auto; margin: 7px 0 0; padding: 2px; list-style: none; overscroll-behavior: contain; scrollbar-color: var(--border-strong) transparent; scrollbar-width: thin; }
.country-picker__options li[role="option"] { min-height: 38px; display: flex; align-items: center; gap: 10px; border-radius: 7px; padding: 6px 9px; color: var(--text-primary); cursor: pointer; transition: color .12s ease, background-color .12s ease; }
.country-picker__options li[role="option"].is-active { background: color-mix(in srgb, var(--accent-primary) 13%, var(--surface-2)); }
.country-picker__options li[role="option"].is-selected { color: var(--accent-text); }
.country-picker__option-flag { width: 21px; flex: 0 0 21px; font-size: 16px; line-height: 1; }
.country-picker__option-name { min-width: 0; flex: 1; overflow: hidden; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.country-picker__code { color: var(--text-secondary); font-size: 10px; font-weight: 700; letter-spacing: .04em; }
.country-picker__check { width: 15px; height: 15px; flex: 0 0 15px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.country-picker__empty { padding: 18px 10px; color: var(--text-secondary); font-size: 12px; text-align: center; }
.country-picker__footer { min-height: 25px; display: flex; align-items: center; gap: 5px; border-top: 1px solid var(--border-subtle); margin-top: 5px; padding: 7px 4px 1px; color: var(--text-secondary); font-size: 9px; }
.country-picker__footer > span:first-child { color: var(--text-secondary); }
.country-picker__keys { margin-inline-start: auto; }
.country-picker__keys b { color: var(--text-primary); }
@keyframes country-panel-in { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { .country-picker__panel { animation: none; } }
</style>
