<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { getIso4217CurrencyCodes, getIso4217CurrencyName } from '../../constants/currencies.js';

let nextPickerId = 0;

const props = defineProps({
  modelValue: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  invalid: { type: Boolean, default: false },
  id: { type: String, default: '' },
  labelledby: { type: String, default: '' },
  placeholder: { type: String, default: 'Select currency' },
  searchPlaceholder: { type: String, default: 'Search currencies or codes…' },
  noResultsLabel: { type: String, default: 'No currencies found.' },
  countLabel: { type: String, default: 'currencies' },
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
const listId = `currency-options-${++nextPickerId}`;
const searchId = `${listId}-search`;
const displayNames = computed(() => {
  try {
    return new Intl.DisplayNames([locale.value], { type: 'currency' });
  } catch {
    return null;
  }
});

function currencyName(code) {
  return getIso4217CurrencyName(code, locale.value, displayNames.value);
}

const currencyOptions = computed(() => {
  let codes = getIso4217CurrencyCodes();
  if (props.modelValue && !codes.includes(props.modelValue)) codes = [...codes, props.modelValue];
  return [...new Set(codes)]
    .map((code) => ({ code, name: currencyName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, locale.value) || a.code.localeCompare(b.code));
});
const selectedCurrency = computed(() => currencyOptions.value.find(({ code }) => code === props.modelValue));
const filteredCurrencies = computed(() => {
  const value = normalize(query.value.trim());
  if (!value) return currencyOptions.value;
  return currencyOptions.value.filter(({ code, name }) => normalize(`${code} ${name}`).includes(value));
});
const activeOptionId = computed(() => filteredCurrencies.value[activeIndex.value]
  ? `${listId}-${filteredCurrencies.value[activeIndex.value].code}`
  : undefined);

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase(locale.value);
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

function selectCurrency(currency) {
  emit('update:modelValue', currency.code);
  closeDropdown(true);
}

function onTriggerKeydown(event) {
  if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
    event.preventDefault();
    openDropdown();
  }
}

function onSearchKeydown(event) {
  const lastIndex = filteredCurrencies.value.length - 1;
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
  } else if (event.key === 'Enter' && filteredCurrencies.value[activeIndex.value]) {
    event.preventDefault();
    selectCurrency(filteredCurrencies.value[activeIndex.value]);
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

watch(query, () => { activeIndex.value = 0; });
watch(activeIndex, async () => {
  await nextTick();
  const activeOption = activeOptionId.value && optionsList.value?.querySelector(`#${CSS.escape(activeOptionId.value)}`);
  activeOption?.scrollIntoView({ block: 'nearest' });
});
watch(isOpen, async (open) => {
  if (!open) return;
  query.value = '';
  const selectedIndex = filteredCurrencies.value.findIndex(({ code }) => code === props.modelValue);
  activeIndex.value = selectedIndex >= 0 ? selectedIndex : 0;
  await nextTick();
  searchInput.value?.focus();
});

onMounted(() => document.addEventListener('pointerdown', onOutsidePointer));
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutsidePointer));
</script>

<template>
  <div ref="root" class="currency-picker" :class="{ 'is-open': isOpen, 'is-invalid': invalid, 'is-disabled': disabled }">
    <button
      :id="id || undefined"
      ref="trigger"
      class="currency-picker__trigger"
      type="button"
      :disabled="disabled"
      aria-haspopup="listbox"
      :aria-expanded="isOpen"
      :aria-controls="listId"
      :aria-labelledby="labelledby || undefined"
      :aria-invalid="invalid ? 'true' : undefined"
      @click="toggleDropdown"
      @keydown="onTriggerKeydown"
    >
      <span class="currency-picker__name" :class="{ 'is-placeholder': !selectedCurrency }" dir="auto">{{ selectedCurrency?.name || placeholder }}</span>
      <span v-if="selectedCurrency" class="currency-picker__code" dir="ltr">{{ selectedCurrency.code }}</span>
      <svg class="currency-picker__chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" /></svg>
    </button>

    <div v-if="isOpen" class="currency-picker__panel">
      <label class="currency-picker__search" :for="searchId">
        <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.7"/><path d="m13 13 4 4"/></svg>
        <input
          :id="searchId"
          ref="searchInput"
          v-model="query"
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
      </label>
      <ul :id="listId" ref="optionsList" class="currency-picker__options" role="listbox" :aria-label="placeholder">
        <li v-for="(currency, index) in filteredCurrencies" :id="`${listId}-${currency.code}`" :key="currency.code" role="option" :aria-selected="currency.code === modelValue" :class="{ 'is-active': index === activeIndex, 'is-selected': currency.code === modelValue }" @mouseenter="activeIndex = index" @mousedown.prevent @click="selectCurrency(currency)">
          <span class="currency-picker__option-name" dir="auto">{{ currency.name }}</span>
          <span class="currency-picker__option-code" dir="ltr">{{ currency.code }}</span>
          <svg v-if="currency.code === modelValue" class="currency-picker__check" viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-8" /></svg>
        </li>
        <li v-if="!filteredCurrencies.length" class="currency-picker__empty" role="presentation">{{ noResultsLabel }}</li>
      </ul>
      <div class="currency-picker__footer"><span>{{ filteredCurrencies.length }} / {{ currencyOptions.length }} {{ countLabel }}</span><span class="currency-picker__keys">↑ ↓ <b>Enter</b></span></div>
    </div>
  </div>
</template>

<style scoped>
.currency-picker { position: relative; min-width: 0; width: 100%; color: var(--text-primary); }
.currency-picker__trigger { width: 100%; min-width: 0; height: 38px; display: flex; align-items: center; gap: 8px; border: 1px solid var(--border-strong); border-radius: 7px; padding: 0 11px; color: var(--text-primary); background: var(--ct-field, var(--surface-1)); font: inherit; text-align: start; cursor: pointer; transition: border-color .16s ease, box-shadow .16s ease, background-color .16s ease; }
.currency-picker__trigger:hover, .currency-picker.is-open .currency-picker__trigger { border-color: var(--accent-primary); background: var(--surface-2); }
.currency-picker__trigger:focus-visible { outline: 0; border-color: var(--accent-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-primary) 22%, transparent); }
.currency-picker.is-invalid .currency-picker__trigger { border-color: var(--danger); }
.currency-picker.is-disabled .currency-picker__trigger { opacity: .65; cursor: not-allowed; }
.currency-picker__name { min-width: 0; flex: 1; overflow: hidden; color: var(--text-primary); text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 400; }
.currency-picker__name.is-placeholder { color: var(--text-secondary); }
.currency-picker__code, .currency-picker__option-code { flex: 0 0 auto; color: var(--text-secondary); font-size: 10px; font-weight: 700; letter-spacing: .04em; }
.currency-picker__chevron { width: 15px; height: 15px; flex: 0 0 15px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; transition: transform .16s ease; }
.currency-picker.is-open .currency-picker__chevron { transform: rotate(180deg); }
.currency-picker__panel { position: absolute; z-index: 50; inset-inline: 0; inset-block-start: calc(100% + 7px); overflow: hidden; border: 1px solid color-mix(in srgb, var(--border-strong) 78%, var(--accent-border)); border-radius: 12px; padding: 9px; background: var(--ct-panel, var(--surface-1)); box-shadow: 0 16px 42px rgba(20, 14, 10, .22), 0 3px 10px rgba(20, 14, 10, .1); animation: currency-panel-in .14s ease-out; }
.currency-picker__search { height: 38px; display: flex; align-items: center; gap: 8px; border: 1px solid var(--border-subtle); border-radius: 8px; padding-inline: 10px; color: var(--text-secondary); background: var(--ct-field, var(--surface-2)); }
.currency-picker__search:focus-within { border-color: var(--accent-primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent-primary) 17%, transparent); }
.currency-picker__search svg { width: 16px; height: 16px; flex: 0 0 16px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; }
.currency-picker__search input { width: 100%; min-width: 0; height: 100%; border: 0 !important; outline: 0 !important; padding: 0 !important; color: var(--text-primary) !important; background: transparent !important; box-shadow: none !important; font: inherit !important; font-size: 12px !important; text-align: start; }
.currency-picker__search input::placeholder { color: var(--text-secondary); opacity: .8; }
.currency-picker__options { max-height: 224px; overflow: auto; margin: 7px 0 0; padding: 2px; list-style: none; overscroll-behavior: contain; scrollbar-color: var(--border-strong) transparent; scrollbar-width: thin; }
.currency-picker__options li[role="option"] { min-height: 38px; display: flex; align-items: center; gap: 10px; border-radius: 7px; padding: 6px 9px; color: var(--text-primary); cursor: pointer; transition: color .12s ease, background-color .12s ease; }
.currency-picker__options li[role="option"].is-active { background: color-mix(in srgb, var(--accent-primary) 13%, var(--surface-2)); }
.currency-picker__options li[role="option"].is-selected { color: var(--accent-text); }
.currency-picker__option-name { min-width: 0; flex: 1; overflow: hidden; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.currency-picker__check { width: 15px; height: 15px; flex: 0 0 15px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.currency-picker__empty { padding: 18px 10px; color: var(--text-secondary); font-size: 12px; text-align: center; }
.currency-picker__footer { min-height: 25px; display: flex; align-items: center; gap: 5px; border-top: 1px solid var(--border-subtle); margin-top: 5px; padding: 7px 4px 1px; color: var(--text-secondary); font-size: 9px; }
.currency-picker__footer > span:first-child { color: var(--text-secondary); }
.currency-picker__keys { margin-inline-start: auto; }
.currency-picker__keys b { color: var(--text-primary); }
@keyframes currency-panel-in { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { .currency-picker__panel { animation: none; } }
</style>
