import test from 'node:test';
import assert from 'node:assert/strict';
import { createRenderer, h, nextTick } from 'vue';
import { normalizePlayerDirectoryResults } from './usePlayerDirectorySearch.js';
import { usePlayerDirectorySearch } from './usePlayerDirectorySearch.js';

function mountSearch(t, listPlayers) {
  let search;
  const renderer = createRenderer({
    createElement: (type) => ({ type, children: [], parent: null }),
    createText: (text) => ({ text, parent: null }),
    createComment: (text) => ({ comment: text, parent: null }),
    setText: (node, text) => { node.text = text; },
    setElementText: (node, text) => { node.text = text; },
    patchProp: (node, key, previous, next) => { node[key] = next; },
    insert(node, parent, anchor = null) {
      node.parent = parent;
      const index = anchor ? parent.children.indexOf(anchor) : -1;
      if (index >= 0) parent.children.splice(index, 0, node);
      else parent.children.push(node);
    },
    remove(node) { if (node.parent) node.parent.children = node.parent.children.filter((item) => item !== node); },
    parentNode: (node) => node.parent,
    nextSibling(node) {
      if (!node.parent) return null;
      return node.parent.children[node.parent.children.indexOf(node) + 1] || null;
    },
  });
  const app = renderer.createApp({
    setup() {
      search = usePlayerDirectorySearch(listPlayers);
      return () => h('div');
    },
  });
  app.mount({ type: 'root', children: [] });
  t.after(() => app.unmount());
  return search;
}

async function flush() {
  await new Promise((resolve) => setImmediate(resolve));
  await nextTick();
}

test('player search options map profile IDs, names, and images without exposing linked user data', () => {
  assert.deepEqual(normalizePlayerDirectoryResults([
    { id: 12, full_name: 'Ahmed Hassan', image: '/ahmed.png', user_id: 900, email: 'private@example.test' },
    { id: '12', name: 'Duplicate profile row', image: '/duplicate.png' },
    { id: 25, name: 'Sara Ali', image: null },
    { id: 36, image: '/missing-name.png' },
  ]), [
    { id: 12, name: 'Ahmed Hassan', image: '/ahmed.png' },
    { id: 25, name: 'Sara Ali', image: '' },
  ]);
});

test('debounced searches avoid extra requests and stale responses cannot replace newer results', async (t) => {
  const calls = [];
  const search = mountSearch(t, (filters) => new Promise((resolve) => calls.push({ filters, resolve })));
  search.search('ah');
  search.search('ahmed');
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].filters.search, 'ahmed');
  calls[0].resolve({ items: [{ id: 1, name: 'Ahmed Old' }], pagination: { currentPage: 1, totalPages: 1 } });
  await flush();

  search.search('ahmed', { immediate: true, force: true });
  search.search('ahmed h', { immediate: true, force: true });
  assert.equal(calls.length, 3);
  calls[2].resolve({ items: [{ id: 3, full_name: 'Ahmed Hassan' }], pagination: { currentPage: 1, totalPages: 1 } });
  await flush();
  calls[1].resolve({ items: [{ id: 2, name: 'Ahmed Old Result' }], pagination: { currentPage: 1, totalPages: 1 } });
  await flush();
  assert.deepEqual(search.items.value, [{ id: 3, name: 'Ahmed Hassan', image: '' }]);
});

test('search pagination keeps existing options and retries a failed next page', async (t) => {
  let pageTwoAttempts = 0;
  const search = mountSearch(t, async ({ page }) => {
    if (page === 1) return { items: [{ id: 1, name: 'Ahmed' }], pagination: { currentPage: 1, totalPages: 2 } };
    pageTwoAttempts += 1;
    if (pageTwoAttempts === 1) throw new Error('temporary failure');
    return { items: [{ id: 1, name: 'Ahmed Updated' }, { id: 2, name: 'Ahmed Ali' }], pagination: { currentPage: 2, totalPages: 2 } };
  });
  search.search('Ahmed', { immediate: true });
  await flush();
  search.loadMore();
  await flush();
  assert.equal(search.error.value, true);
  assert.deepEqual(search.items.value.map((player) => player.id), [1]);
  search.retry();
  await flush();
  assert.equal(search.error.value, false);
  assert.deepEqual(search.items.value.map((player) => player.id), [1, 2]);
  assert.equal(search.items.value[0].name, 'Ahmed Updated');
});
