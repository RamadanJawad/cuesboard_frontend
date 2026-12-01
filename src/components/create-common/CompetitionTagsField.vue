<script setup>
import { ref } from 'vue';

const props = defineProps({ modelValue: { type: Array, default: () => [] } });
const emit = defineEmits(['update:modelValue']);
const input = ref('');

function add(values) {
  const tags = [...props.modelValue];
  const existing = new Set(tags.map((tag) => String(tag).toLocaleLowerCase()));
  values.flatMap((value) => String(value).split(',')).map((value) => value.trim()).filter(Boolean).forEach((tag) => {
    const key = tag.toLocaleLowerCase();
    if (!existing.has(key)) { existing.add(key); tags.push(tag); }
  });
  emit('update:modelValue', tags);
}
function onInput(event) {
  const values = event.target.value.split(',');
  if (values.length > 1) { add(values.slice(0, -1)); input.value = values.at(-1).trimStart(); }
  else input.value = event.target.value;
}
function commit() { if (input.value.trim()) add([input.value]); input.value = ''; }
function remove(tag) { emit('update:modelValue', props.modelValue.filter((item) => item !== tag)); }
function keydown(event) {
  if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); commit(); }
  else if (event.key === 'Backspace' && !input.value && props.modelValue.length) remove(props.modelValue.at(-1));
}
</script>

<template>
  <label class="ct-field ct-field--wide">
    <span>{{ $t('competitionFields.tags') }}</span>
    <span class="ct-tag-input" @click="($event.currentTarget.querySelector('input'))?.focus()">
      <button v-for="tag in modelValue" :key="tag" type="button" :aria-label="$t('common.actions.remove') + ': ' + tag" @click.stop="remove(tag)">{{ tag }} <span aria-hidden="true">×</span></button>
      <input :value="input" type="text" :aria-label="$t('competitionFields.tags')" :placeholder="$t('competitionFields.tags')" @input="onInput" @keydown="keydown" @blur="commit">
    </span>
  </label>
</template>
