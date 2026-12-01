<script setup>
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import '../../assets/styles/organizer-articles.css';

const emit = defineEmits(['notice']);
const route = useRoute();
const router = useRouter();
const store = useStore();
const { t } = useI18n();
const isNew = computed(() => route.name === 'organizer-article-new');
const article = computed(() => store.getters['organizerArticles/currentArticle']);
const categories = computed(() => store.getters['organizerArticles/categories']);
const loading = computed(() => store.getters['organizerArticles/detailLoading']);
const detailError = computed(() => store.getters['organizerArticles/detailError']);
const saving = computed(() => store.getters['organizerArticles/saving']);
const title = ref('');
const categoryId = ref('');
const description = ref('');
const coverFile = ref(null);
const coverPreview = ref('');
const redirectType = ref('');
const redirectTargetId = ref('');
const validation = ref('');
const pendingStatus = computed(() => article.value?.status === 'pending_review');
let objectUrl;

onMounted(async () => {
  try { await store.dispatch('organizerArticles/loadCategories'); } catch { /* form remains usable without a category */ }
  if (!isNew.value) {
    try {
      const record = await store.dispatch('organizerArticles/loadOne', route.params.id);
      hydrate(record);
    } catch { /* visible error state provides retry/back */ }
  }
});
watch(() => route.params.id, async (id, previous) => {
  if (id && id !== previous) {
    try { hydrate(await store.dispatch('organizerArticles/loadOne', id)); } catch { /* error state rendered */ }
  }
});
onBeforeUnmount(() => { if (objectUrl) URL.revokeObjectURL(objectUrl); });

function hydrate(record) {
  const value = record?.article || record || {};
  title.value = value.title || '';
  categoryId.value = value.article_category_id ?? value.category?.id ?? '';
  description.value = value.description || '';
  coverPreview.value = value.cover || '';
  redirectType.value = value.redirect_type || '';
  redirectTargetId.value = value.redirect_player_id ?? value.redirect_competition_id ?? '';
}
function onCoverChange(event) {
  const file = event.target.files?.[0];
  validation.value = '';
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { validation.value = t('organizer.articles.coverTypeError'); event.target.value = ''; return; }
  if (file.size > 10 * 1024 * 1024) { validation.value = t('organizer.articles.coverSizeError'); event.target.value = ''; return; }
  coverFile.value = file;
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = URL.createObjectURL(file);
  coverPreview.value = objectUrl;
}
function values() {
  const data = { title: title.value.trim(), description: description.value, article_category_id: categoryId.value || '', redirect_type: redirectType.value || '' };
  if (coverFile.value) data.cover = coverFile.value;
  if (redirectType.value === 'player') data.redirect_player_id = redirectTargetId.value;
  if (['tournament', 'league'].includes(redirectType.value)) data.redirect_competition_id = redirectTargetId.value;
  return data;
}
async function persist() {
  validation.value = '';
  if (pendingStatus.value) { validation.value = t('organizer.articles.pendingEditError'); return null; }
  try {
    if (isNew.value) {
      const result = await store.dispatch('organizerArticles/create', values());
      const record = result?.article || result;
      const id = record?.id;
      if (id) await router.replace({ name: 'organizer-article-edit', params: { id } });
      else await router.replace({ name: 'organizer-articles' });
      return record;
    }
    return await store.dispatch('organizerArticles/update', { id: route.params.id, values: values() });
  } catch (error) {
    validation.value = error.message || t('organizer.articles.saveError');
    return null;
  }
}
async function saveDraft() {
  const result = await persist();
  if (result) emit('notice', t('organizer.articles.saved'));
}
async function submitForReview() {
  if (!title.value.trim()) { validation.value = t('organizer.articles.titleRequired'); return; }
  if (!coverPreview.value) { validation.value = t('organizer.articles.coverRequired'); return; }
  if (redirectType.value && !redirectTargetId.value.trim()) { validation.value = t('organizer.articles.redirectTargetRequired'); return; }
  const saved = await persist();
  if (!saved) return;
  const id = saved.id || route.params.id;
  try {
    await store.dispatch('organizerArticles/submit', id);
    emit('notice', t('organizer.articles.submitted'));
    router.push({ name: 'organizer-articles' });
  } catch (error) { validation.value = error.message || t('organizer.articles.submitError'); }
}
async function retry() {
  try { hydrate(await store.dispatch('organizerArticles/loadOne', route.params.id)); } catch { /* keep error rendered */ }
}
</script>

<template>
  <div class="org-shell org-articles-page org-article-editor">
    <RouterLink class="org-article-back" :to="{ name: 'organizer-articles' }"><svg class="org-icon" aria-hidden="true"><use href="#i-arrow" /></svg>{{ t('organizer.articles.back') }}</RouterLink>
    <header class="org-page-heading org-articles-heading"><div><span class="org-articles-kicker">{{ t('organizer.articles.kicker') }}</span><h1>{{ isNew ? t('organizer.articles.newTitle') : t('organizer.articles.editTitle') }}</h1><p>{{ t('organizer.articles.editorSubtitle') }}</p></div><span v-if="article?.status" class="org-article-status" :class="`is-${article.status}`">{{ t(`organizer.articles.status.${article.status}`) }}</span></header>
    <section v-if="loading && !article && !isNew" class="org-articles-state" role="status">{{ t('organizer.articles.loadingArticle') }}</section>
    <section v-else-if="detailError && !article && !isNew" class="org-articles-state org-articles-state--error" role="alert"><p>{{ detailError }}</p><button class="org-button org-button--outline" type="button" @click="retry">{{ t('organizer.common.retry') }}</button></section>
    <form v-else class="org-article-form" @submit.prevent="saveDraft">
      <div v-if="pendingStatus" class="org-article-notice">{{ t('organizer.articles.pendingEditError') }}</div>
      <label class="org-article-field org-article-field--title"><span>{{ t('organizer.articles.titleField') }}</span><input v-model="title" type="text" maxlength="180" :placeholder="t('organizer.articles.titlePlaceholder')" :disabled="pendingStatus"><small>{{ title.length }} / 180</small></label>
      <label class="org-article-field org-article-field--category"><span>{{ t('organizer.articles.category') }}</span><select v-model="categoryId" :disabled="pendingStatus"><option value="">{{ t('organizer.articles.selectCategory') }}</option><option v-for="item in categories" :key="item.id" :value="String(item.id)">{{ item.name }}</option></select></label>
      <label class="org-article-field org-article-field--wide"><span>{{ t('organizer.articles.description') }}</span><textarea v-model="description" rows="13" maxlength="500000" :placeholder="t('organizer.articles.descriptionPlaceholder')" :disabled="pendingStatus"></textarea><small>{{ t('organizer.articles.htmlHelp') }}</small></label>
      <fieldset class="org-article-field org-article-field--wide"><legend>{{ t('organizer.articles.cover') }}</legend><label class="org-article-cover"><img v-if="coverPreview" :src="coverPreview" alt=""><span v-else class="org-article-cover__empty">{{ t('organizer.articles.coverHelp') }}</span><input type="file" accept="image/jpeg,image/png,image/webp" :disabled="pendingStatus" @change="onCoverChange"></label></fieldset>
      <section class="org-article-redirect"><div><h2>{{ t('organizer.articles.redirectTitle') }}</h2><p>{{ t('organizer.articles.redirectHelp') }}</p></div><label class="org-article-field"><span>{{ t('organizer.articles.redirectType') }}</span><select v-model="redirectType" :disabled="pendingStatus"><option value="">{{ t('organizer.articles.noRedirect') }}</option><option value="player">{{ t('organizer.articles.player') }}</option><option value="tournament">{{ t('organizer.common.tournament') }}</option><option value="league">{{ t('organizer.common.league') }}</option></select></label><label v-if="redirectType" class="org-article-field"><span>{{ redirectType === 'player' ? t('organizer.articles.playerId') : t('organizer.articles.competitionId') }}</span><input v-model="redirectTargetId" inputmode="numeric" :disabled="pendingStatus"></label></section>
      <p v-if="validation" class="org-article-form-error" role="alert">{{ validation }}</p>
      <footer class="org-article-form__actions"><RouterLink class="org-button org-button--outline" :to="{ name: 'organizer-articles' }">{{ t('organizer.common.cancel') }}</RouterLink><button class="org-button org-button--outline" type="submit" :disabled="saving || pendingStatus">{{ saving ? t('organizer.articles.saving') : t('organizer.articles.saveDraft') }}</button><button class="org-button org-button--gold" type="button" :disabled="saving || pendingStatus" @click="submitForReview">{{ saving ? t('organizer.articles.saving') : t('organizer.articles.submitForReview') }}</button></footer>
    </form>
  </div>
</template>
