<script setup>
defineProps({ player: { type: Object, required: true } });
defineEmits(['select']);
</script>

<template>
  <article class="sr-player-card">
    <img :src="player.image" :alt="player.name" :style="{ objectPosition: player.imagePosition }">
    <div>
      <h3><span :class="['flag', `flag--${player.countryCode}`]"></span>{{ player.name }}</h3>
      <p><span :class="['flag', `flag--${player.countryCode}`]"></span>{{ player.country }}</p>
      <p><svg class="sr-icon sr-icon--gold"><use href="#i-trophy" /></svg>{{ player.ranking }}</p>
      <button type="button" @click="$emit('select', player)">{{ $t('common.actions.viewProfile') }}</button>
    </div>
  </article>
</template>
