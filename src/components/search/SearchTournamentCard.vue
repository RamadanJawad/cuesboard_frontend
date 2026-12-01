<script setup>
defineProps({ tournament: { type: Object, required: true } });
</script>

<template>
  <article class="sr-tournament-card">
    <div class="sr-tournament-card__image">
      <img :src="tournament.image" :alt="`${tournament.name} tournament`" :style="{ objectPosition: tournament.imagePosition }">
      <span v-if="tournament.status" class="sr-status">{{ tournament.status }}</span>
      <strong>{{ tournament.name }}</strong>
    </div>
    <div class="sr-tournament-card__body">
      <h3>{{ tournament.name }}</h3>
      <p><svg class="sr-icon"><use href="#i-calendar" /></svg>{{ tournament.dates }} <span><svg class="sr-icon"><use href="#h-users" /></svg>{{ tournament.players }}</span></p>
      <p><svg class="sr-icon sr-icon--pin"><use href="#i-pin" /></svg><span :class="['flag', `flag--${tournament.country}`]"></span>{{ tournament.location }}</p>
      <em>{{ tournament.gameType }}</em>
    </div>
  </article>
</template>
