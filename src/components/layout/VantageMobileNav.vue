<template>
  <nav class="mobile-nav" aria-label="Mobile navigation">
    <router-link to="/" exact-active-class="active">
      <svg class="icon"><use href="#i-home"/></svg>
      Home
    </router-link>
    <router-link to="/tournaments" active-class="active">
      <svg class="icon"><use href="#i-trophy"/></svg>
      Events
    </router-link>
    <router-link to="/live" active-class="active">
      <span><svg class="icon"><use href="#i-live"/></svg></span>
      Live
    </router-link>
    <a href="/#rankings">
      <svg class="icon"><use href="#i-bars"/></svg>
      Ranks
    </a>
    <a href="/#players">
      <svg class="icon"><use href="#i-user"/></svg>
      Players
    </a>
  </nav>
</template>
