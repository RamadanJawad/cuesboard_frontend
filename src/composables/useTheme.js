import { computed, ref } from 'vue';

const storedTheme = window.localStorage.getItem('cuearena-theme');
const theme = ref(storedTheme || document.documentElement.dataset.theme || 'light');

function applyTheme(value) {
  theme.value = value;
  document.documentElement.dataset.theme = value;
  window.localStorage.setItem('cuearena-theme', value);
}

applyTheme(theme.value);

export function useTheme() {
  const isLight = computed(() => theme.value === 'light');
  const themeLabel = computed(() => isLight.value ? 'Switch to dark mode' : 'Switch to light mode');
  function toggleTheme() { applyTheme(isLight.value ? 'dark' : 'light'); }
  return { theme, isLight, themeLabel, toggleTheme };
}
