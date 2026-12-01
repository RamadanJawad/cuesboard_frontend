<script setup>
defineEmits(['navigate']);
</script>

<template>
  <footer class="footer">
    <div class="app-container shell">
      <router-link class="brand" to="/" aria-label="CueBoard home">
        <img src="/images/cueboard-app-logo.png" alt="" />
      </router-link>
      <p>A better way to follow the game.</p>
      <nav>
        <router-link to="/tournaments">Tournaments</router-link>
        <router-link to="/live">Live</router-link>
        <a href="/#rankings">Rankings</a>
        <button type="button" @click="$emit('navigate', 'Support')">Support</button>
      </nav>
      <small>© 2026 CueBoard</small>
    </div>
  </footer>
</template>
