<script setup>
defineEmits(['navigate']);
</script>

<template>
  <header class="topbar">
    <div class="app-container shell topbar-inner">
      <router-link class="brand" to="/" aria-label="CueBoard home">
        <img src="/images/cueboard-app-logo.png" alt="" />
      </router-link>
      <nav class="main-nav" aria-label="Primary navigation">
        <router-link to="/" exact-active-class="active">Home</router-link>
        <router-link to="/tournaments" active-class="active">Tournaments</router-link>
        <router-link to="/live" active-class="active"><b></b>Live</router-link>
        <a href="/#rankings">Rankings</a>
        <a href="/#players">Players</a>
      </nav>
      <div class="top-actions">
        <button class="search-button" type="button" @click="$emit('navigate', 'Search')">
          <svg class="icon"><use href="#i-search"/></svg>
          <span>Search</span>
        </button>
        <button class="circle-button" type="button" aria-label="Notifications" @click="$emit('navigate', 'Notifications')">
          <svg class="icon"><use href="#i-bell"/></svg>
        </button>
        <button class="avatar profile" type="button" aria-label="Open profile" @click="$emit('navigate', 'Profile')">MA</button>
      </div>
    </div>
  </header>
</template>
