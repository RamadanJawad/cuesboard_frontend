<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { getTimeZoneOptions } from '../../utils/timeZoneOptions.js';

let nextPickerId = 0;
const options = getTimeZoneOptions();

const props = defineProps({
  modelValue: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  invalid: { type: Boolean, default: false },
  id: { type: String, default: '' },
  placeholder: { type: String, default: 'Select a time zone' },
  searchPlaceholder: { type: String, default: 'Search time zones…' },
  noResultsLabel: { type: String, default: 'No time zones found.' },
  countLabel: { type: String, default: 'time zones' },
});

const emit = defineEmits(['update:modelValue']);
const root = ref(null);
const trigger = ref(null);
const searchInput = ref(null);
const optionsList = ref(null);
const isOpen = ref(false);
const query = ref('');
const activeIndex = ref(0);
const listId = `timezone-options-${++nextPickerId}`;
const searchId = `${listId}-search`;
const selectedTimeZone = computed(() => options.find((option) => option.value === props.modelValue));

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
}

const filteredOptions = computed(() => {
  const value = normalize(query.value.trim());
  if (!value) return options;
  return options.filter((option) => normalize(`${option.label} ${option.value}`).includes(value));
});
const optionId = (timeZone) => `${listId}-${encodeURIComponent(timeZone)}`;
const activeOptionId = computed(() => filteredOptions.value[activeIndex.value]
  ? optionId(filteredOptions.value[activeIndex.value].value)
  : undefined);

function closeDropdown(returnFocus = false) {
  isOpen.value = false;
  query.value = '';
  activeIndex.value = 0;
  if (returnFocus) nextTick(() => trigger.value?.focus());
}

function toggleDropdown() {
  if (props.disabled) return;
  isOpen.value ? closeDropdown() : (isOpen.value = true);
}

function selectTimeZone(option) {
  emit('update:modelValue', option.value);
  closeDropdown(true);
}

function onTriggerKeydown(event) {
  if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
    event.preventDefault();
    isOpen.value = true;
  }
}

function onSearchKeydown(event) {
  const lastIndex = filteredOptions.value.length - 1;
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
  } else if (event.key === 'Enter' && filteredOptions.value[activeIndex.value]) {
    event.preventDefault();
    selectTimeZone(filteredOptions.value[activeIndex.value]);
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
  const selectedIndex = filteredOptions.value.findIndex((option) => option.value === props.modelValue);
  activeIndex.value = selectedIndex >= 0 ? selectedIndex : 0;
  await nextTick();
  searchInput.value?.focus();
});

onMounted(() => document.addEventListener('pointerdown', onOutsidePointer));
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutsidePointer));
</script>

<template>
  <div ref="root" class="timezone-picker" :class="{ 'is-open': isOpen, 'is-invalid': invalid, 'is-disabled': disabled }">
    <button
      :id="id || undefined"
      ref="trigger"
      class="timezone-picker__trigger"
      type="button"
      :disabled="disabled"
      aria-haspopup="listbox"
      :aria-expanded="isOpen"
      :aria-controls="listId"
      :aria-invalid="invalid ? 'true' : undefined"
      @click="toggleDropdown"
      @keydown="onTriggerKeydown"
    >
      <svg class="timezone-picker__icon" aria-hidden="true"><use href="#org-clock" /></svg>
      <span class="timezone-picker__value" :class="{ 'is-placeholder': !selectedTimeZone }" dir="ltr">{{ selectedTimeZone?.label || placeholder }}</span>
      <svg class="timezone-picker__chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" /></svg>
    </button>

    <div v-if="isOpen" class="timezone-picker__panel">
      <label class="timezone-picker__search" :for="searchId">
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
      </label>
      <ul :id="listId" ref="optionsList" class="timezone-picker__options" role="listbox" :aria-label="placeholder">
        <li
          v-for="(option, index) in filteredOptions"
          :id="optionId(option.value)"
          :key="option.value"
          role="option"
          :aria-selected="option.value === modelValue"
          :class="{ 'is-active': index === activeIndex, 'is-selected': option.value === modelValue }"
          @mouseenter="activeIndex = index"
          @mousedown.prevent
          @click="selectTimeZone(option)"
        >
          <span class="timezone-picker__option-name" dir="ltr">{{ option.label }}</span>
          <svg v-if="option.value === modelValue" class="timezone-picker__check" viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-8" /></svg>
        </li>
        <li v-if="!filteredOptions.length" class="timezone-picker__empty" role="presentation">{{ noResultsLabel }}</li>
      </ul>
      <div class="timezone-picker__footer"><span>{{ filteredOptions.length }} / {{ options.length }} {{ countLabel }}</span><span class="timezone-picker__keys">↑ ↓ <b>Enter</b></span></div>
    </div>
  </div>
</template>

<style scoped>
.timezone-picker { position: relative; min-width: 0; width: 100%; color: var(--text-primary); }
.timezone-picker__trigger { width: 100%; min-width: 0; height: 37px; display: flex; align-items: center; gap: 10px; border: 1px solid var(--border-strong); border-radius: 6px; padding: 0 12px; color: var(--text-primary); background: var(--surface-1); font: inherit; text-align: start; cursor: pointer; transition: border-color .16s ease, box-shadow .16s ease, background-color .16s ease; }
.timezone-picker__trigger:hover, .timezone-picker.is-open .timezone-picker__trigger { border-color: var(--accent-primary); background: var(--surface-2); }
.timezone-picker__trigger:focus-visible { outline: 0; border-color: var(--accent-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-primary) 22%, transparent); }
.timezone-picker.is-invalid .timezone-picker__trigger { border-color: var(--accent-danger, #a8322a); }
.timezone-picker.is-disabled .timezone-picker__trigger { opacity: .65; cursor: wait; }
.timezone-picker__icon { width: 18px; height: 18px; flex: 0 0 18px; fill: none; stroke: var(--accent-text); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.timezone-picker__value { min-width: 0; flex: 1; overflow: hidden; color: var(--text-primary); text-overflow: ellipsis; white-space: nowrap; font-size: 13px; font-weight: 400; text-align: start; }
.timezone-picker__value.is-placeholder { color: var(--text-secondary); }
.timezone-picker__chevron { width: 15px; height: 15px; flex: 0 0 15px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; transition: transform .16s ease; }
.timezone-picker.is-open .timezone-picker__chevron { transform: rotate(180deg); }
.timezone-picker__panel { position: absolute; z-index: 50; inset-inline: 0; inset-block-start: calc(100% + 7px); overflow: hidden; border: 1px solid color-mix(in srgb, var(--border-strong) 78%, var(--accent-border)); border-radius: 12px; padding: 9px; background: var(--surface-1); box-shadow: 0 16px 42px rgba(20, 14, 10, .22), 0 3px 10px rgba(20, 14, 10, .1); animation: timezone-panel-in .14s ease-out; }
.timezone-picker__search { height: 38px; display: flex; align-items: center; gap: 8px; border: 1px solid var(--border-subtle); border-radius: 8px; padding-inline: 10px; color: var(--text-secondary); background: var(--surface-2); }
.timezone-picker__search:focus-within { border-color: var(--accent-primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent-primary) 17%, transparent); }
.timezone-picker__search svg { width: 16px; height: 16px; flex: 0 0 16px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; }
.timezone-picker__search input { width: 100%; min-width: 0; height: 100%; border: 0 !important; outline: 0 !important; padding: 0 !important; color: var(--text-primary) !important; background: transparent !important; box-shadow: none !important; font: inherit !important; font-size: 12px !important; text-align: left; }
.timezone-picker__search input::placeholder { color: var(--text-secondary); opacity: .8; }
.timezone-picker__options { max-height: min(260px, 40vh); overflow: auto; margin: 7px 0 0; padding: 2px; list-style: none; overscroll-behavior: contain; scrollbar-color: var(--border-strong) transparent; scrollbar-width: thin; }
.timezone-picker__options li[role="option"] { min-height: 38px; display: flex; align-items: center; gap: 10px; border-radius: 7px; padding: 6px 9px; color: var(--text-primary); cursor: pointer; transition: color .12s ease, background-color .12s ease; }
.timezone-picker__options li[role="option"].is-active { background: color-mix(in srgb, var(--accent-primary) 13%, var(--surface-2)); }
.timezone-picker__options li[role="option"].is-selected { color: var(--accent-text); }
.timezone-picker__option-name { min-width: 0; flex: 1; overflow: hidden; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.timezone-picker__check { width: 15px; height: 15px; flex: 0 0 15px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.timezone-picker__empty { padding: 18px 10px; color: var(--text-secondary); font-size: 12px; text-align: center; }
.timezone-picker__footer { min-height: 25px; display: flex; align-items: center; gap: 5px; border-top: 1px solid var(--border-subtle); margin-top: 5px; padding: 7px 4px 1px; color: var(--text-secondary); font-size: 9px; }
.timezone-picker__keys { margin-inline-start: auto; }
.timezone-picker__keys b { color: var(--text-primary); }
@keyframes timezone-panel-in { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { .timezone-picker__panel { animation: none; } }
</style>
