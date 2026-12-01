import { onBeforeUnmount, ref } from 'vue';
import { playersService } from '../services/modules/players.service.js';

const PAGE_SIZE = 20;
const DEBOUNCE_MS = 250;

export function normalizePlayerDirectoryResults(items = []) {
  const seen = new Set();
  return (Array.isArray(items) ? items : []).reduce((players, item) => {
    if (item?.id == null) return players;
    const key = String(item.id);
    const name = String(item.name || item.full_name || '').trim();
    if (!name || seen.has(key)) return players;
    seen.add(key);
    players.push({ id: item.id, name, image: item.image || '' });
    return players;
  }, []);
}

export function usePlayerDirectorySearch(listPlayers = (filters) => playersService.list(filters)) {
  const items = ref([]);
  const loading = ref(false);
  const error = ref(false);
  const page = ref(1);
  const totalPages = ref(1);
  const searchedQuery = ref(null);
  const requestedQuery = ref(null);
  const failedPage = ref(null);
  const failedAppend = ref(false);
  let requestSequence = 0;
  let debounceTimer = null;
  let lastRequestedQuery = null;

  async function fetchPage(query, requestedPage, append, sequence) {
    if (sequence !== requestSequence) return;
    loading.value = true;
    error.value = false;
    try {
      const response = await listPlayers({ search: query, page: requestedPage, perPage: PAGE_SIZE });
      if (sequence !== requestSequence) return;
      const nextItems = normalizePlayerDirectoryResults(response?.items);
      if (append) {
        const merged = new Map(items.value.map((player) => [String(player.id), player]));
        nextItems.forEach((player) => merged.set(String(player.id), player));
        items.value = [...merged.values()];
      } else {
        items.value = nextItems;
      }
      page.value = Number(response?.pagination?.currentPage) || requestedPage;
      totalPages.value = Math.max(1, Number(response?.pagination?.totalPages) || 1);
      searchedQuery.value = query;
      failedPage.value = null;
      failedAppend.value = false;
    } catch {
      if (sequence !== requestSequence) return;
      error.value = true;
      failedPage.value = requestedPage;
      failedAppend.value = append;
      if (!append) items.value = [];
    } finally {
      if (sequence === requestSequence) loading.value = false;
    }
  }

  function search(query, { immediate = false, force = false } = {}) {
    const normalizedQuery = String(query || '').trim();
    if (!force && lastRequestedQuery === normalizedQuery) return;
    lastRequestedQuery = normalizedQuery;
    requestedQuery.value = normalizedQuery;
    failedPage.value = null;
    failedAppend.value = false;
    if (debounceTimer) clearTimeout(debounceTimer);
    const sequence = ++requestSequence;
    error.value = false;
    loading.value = true;
    items.value = [];
    if (immediate) {
      fetchPage(normalizedQuery, 1, false, sequence);
      return;
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      fetchPage(normalizedQuery, 1, false, sequence);
    }, DEBOUNCE_MS);
  }

  function loadMore() {
    if (loading.value || page.value >= totalPages.value || searchedQuery.value == null) return;
    const sequence = ++requestSequence;
    fetchPage(searchedQuery.value, page.value + 1, true, sequence);
  }

  function retry() {
    if (failedAppend.value && searchedQuery.value != null && failedPage.value != null) {
      const sequence = ++requestSequence;
      error.value = false;
      loading.value = true;
      fetchPage(searchedQuery.value, failedPage.value, true, sequence);
      return;
    }
    search(requestedQuery.value ?? '', { immediate: true, force: true });
  }

  function cancel() {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = null;
    requestSequence += 1;
  }

  onBeforeUnmount(cancel);

  return { items, loading, error, page, totalPages, searchedQuery, search, loadMore, retry, cancel };
}
