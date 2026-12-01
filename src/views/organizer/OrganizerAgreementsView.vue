<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import { sanitizeRichText } from '../../utils/sanitizeRichText';

const emit = defineEmits(['notice']);
const store = useStore();
const { t, locale, tm, rt } = useI18n();
const editor = ref(null);
const loading = ref(true);
const saving = ref(false);
const previewAccepted = ref(false);
const showValidation = ref(false);
const savedSnapshot = ref(null);
const isPersisted = ref(false);
const formTouched = ref(false);
const agreement = reactive({ title: '', description: '', content: '', required: true });

const previewContent = computed(() => sanitizeRichText(agreement.content));
const hasEditorText = computed(() => {
  if (typeof document === 'undefined') return false;
  const parsed = new DOMParser().parseFromString(agreement.content, 'text/html');
  return Boolean(parsed.body.textContent?.trim());
});
const titleInvalid = computed(() => showValidation.value && !agreement.title.trim());
const contentInvalid = computed(() => showValidation.value && !hasEditorText.value);

function emptyAgreement() {
  return {
    title: t('organizer.pages.agreements.titleDefault'),
    description: t('organizer.pages.agreements.descriptionDefault'),
    content: '',
    required: true,
  };
}

function applyAgreement(value) {
  const next = value || emptyAgreement();
  Object.assign(agreement, {
    title: String(next.title ?? t('organizer.pages.agreements.titleDefault')),
    description: String(next.description ?? t('organizer.pages.agreements.descriptionDefault')),
    content: sanitizeRichText(String(next.content || '')),
    required: next.required !== false,
  });
  previewAccepted.value = false;
  showValidation.value = false;
  savedSnapshot.value = { ...agreement };
}

async function syncEditor() {
  await nextTick();
  if (editor.value) editor.value.innerHTML = agreement.content;
}

function syncFromEditor() {
  formTouched.value = true;
  agreement.content = editor.value?.innerHTML || '';
}

function markTouched() {
  formTouched.value = true;
}

function runEditorCommand(command, value = null) {
  if (!editor.value) return;
  editor.value.focus();
  document.execCommand(command, false, value);
  syncFromEditor();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function useTemplate() {
  markTouched();
  const template = tm('organizer.pages.agreements.template');
  const sections = [
    [rt(template.eligibility), rt(template.eligibilityPrompt)],
    [rt(template.registration), rt(template.registrationPrompt)],
    [rt(template.rules), rt(template.rulesPrompt)],
    [rt(template.conduct), rt(template.conductPrompt)],
  ];
  const templateHtml = sections.map(([heading, prompt]) => `<h3>${escapeHtml(heading)}</h3><p>${escapeHtml(prompt)}</p>`).join('');
  const existing = sanitizeRichText(agreement.content);
  agreement.content = existing ? `${existing}<p><br></p>${templateHtml}` : templateHtml;
  syncEditor();
}

function cancelChanges() {
  const snapshot = isPersisted.value ? savedSnapshot.value : emptyAgreement();
  formTouched.value = false;
  applyAgreement(snapshot || emptyAgreement());
  syncEditor();
}

async function saveAgreement() {
  showValidation.value = true;
  syncFromEditor();
  if (!agreement.title.trim() || !hasEditorText.value) return;

  saving.value = true;
  try {
    const payload = {
      ...agreement,
      title: agreement.title.trim(),
      description: agreement.description.trim(),
      content: sanitizeRichText(agreement.content),
    };
    const saved = await store.dispatch('organizer/saveAgreements', payload);
    isPersisted.value = true;
    formTouched.value = false;
    applyAgreement(saved);
    await syncEditor();
    emit('notice', t('organizer.pages.agreements.saveSuccess'));
  } catch {
    emit('notice', t('organizer.pages.agreements.saveError'));
  } finally {
    saving.value = false;
  }
}

function handlePreviewContinue() {
  emit('notice', t('organizer.common.soon'));
}

onMounted(async () => {
  try {
    const stored = await store.dispatch('organizer/loadAgreements');
    isPersisted.value = Boolean(stored);
    formTouched.value = false;
    applyAgreement(stored);
  } catch {
    isPersisted.value = false;
    formTouched.value = false;
    applyAgreement(null);
  } finally {
    loading.value = false;
    await syncEditor();
  }
});

watch(locale, async () => {
  if (isPersisted.value || formTouched.value) return;
  applyAgreement(null);
  await syncEditor();
});
</script>

<template>
  <section class="org-shell org-agreements">
    <header class="org-agreements__heading">
      <div>
        <h1>{{ t('organizer.pages.agreements.title') }}</h1>
        <p>{{ t('organizer.pages.agreements.subtitle') }}</p>
      </div>
    </header>

    <div v-if="loading" class="org-agreements__loading" role="status">
      {{ t('organizer.common.loading') }}
    </div>

    <div v-else class="org-agreements__layout">
      <section class="org-agreements__editor-panel org-panel" :aria-label="t('organizer.pages.agreements.editor')">
        <header class="org-agreements__panel-heading">
          <h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-document" /></svg>{{ t('organizer.pages.agreements.editor') }}</h2>
          <button class="org-button org-button--outline org-button--small" type="button" @click="useTemplate">
            <svg class="org-icon" aria-hidden="true"><use href="#org-document" /></svg>
            {{ t('organizer.pages.agreements.useTemplate') }}
          </button>
        </header>

        <div class="org-agreements__fields">
          <label class="org-agreements__field">
            <span>{{ t('organizer.pages.agreements.titleLabel') }} <b aria-hidden="true">*</b></span>
            <input v-model="agreement.title" type="text" maxlength="100" :aria-invalid="titleInvalid" :placeholder="t('organizer.pages.agreements.titleDefault')" @input="markTouched">
            <small v-if="titleInvalid" class="org-agreements__error" role="alert">{{ t('organizer.pages.agreements.titleRequired') }}</small>
          </label>

          <label class="org-agreements__field">
            <span>{{ t('organizer.pages.agreements.description') }} <small>({{ t('organizer.pages.agreements.optional') }})</small></span>
            <textarea v-model="agreement.description" rows="2" maxlength="500" :placeholder="t('organizer.pages.agreements.descriptionDefault')" @input="markTouched"></textarea>
          </label>

          <div class="org-agreements__field">
            <span>{{ t('organizer.pages.agreements.content') }} <b aria-hidden="true">*</b></span>
            <div class="org-agreements__rich-editor" :class="{ 'is-invalid': contentInvalid }">
              <div class="org-agreements__toolbar" role="toolbar" :aria-label="t('organizer.pages.agreements.content')">
                <select :aria-label="t('organizer.pages.agreements.paragraph')" :value="'p'" @change="runEditorCommand('formatBlock', `<${$event.target.value}>`)">
                  <option value="p">{{ t('organizer.pages.agreements.paragraph') }}</option>
                  <option value="h2">{{ t('organizer.pages.agreements.heading') }}</option>
                </select>
                <span class="org-agreements__toolbar-divider" aria-hidden="true"></span>
                <button type="button" :aria-label="t('organizer.pages.agreements.bold')" :title="t('organizer.pages.agreements.bold')" @mousedown.prevent @click="runEditorCommand('bold')"><b>B</b></button>
                <button type="button" :aria-label="t('organizer.pages.agreements.italic')" :title="t('organizer.pages.agreements.italic')" @mousedown.prevent @click="runEditorCommand('italic')"><i>I</i></button>
                <button type="button" :aria-label="t('organizer.pages.agreements.underline')" :title="t('organizer.pages.agreements.underline')" @mousedown.prevent @click="runEditorCommand('underline')"><u>U</u></button>
                <span class="org-agreements__toolbar-divider" aria-hidden="true"></span>
                <button type="button" :aria-label="t('organizer.pages.agreements.bulletList')" :title="t('organizer.pages.agreements.bulletList')" @mousedown.prevent @click="runEditorCommand('insertUnorderedList')"><svg class="org-icon" aria-hidden="true"><use href="#org-list" /></svg></button>
                <button type="button" :aria-label="t('organizer.pages.agreements.numberedList')" :title="t('organizer.pages.agreements.numberedList')" @mousedown.prevent @click="runEditorCommand('insertOrderedList')"><svg class="org-icon" aria-hidden="true"><use href="#org-list-numbered" /></svg></button>
                <span class="org-agreements__toolbar-spacer"></span>
                <button type="button" :aria-label="t('organizer.pages.agreements.undo')" :title="t('organizer.pages.agreements.undo')" @mousedown.prevent @click="runEditorCommand('undo')"><svg class="org-icon" aria-hidden="true"><use href="#org-undo" /></svg></button>
                <button type="button" :aria-label="t('organizer.pages.agreements.redo')" :title="t('organizer.pages.agreements.redo')" @mousedown.prevent @click="runEditorCommand('redo')"><svg class="org-icon" aria-hidden="true"><use href="#org-redo" /></svg></button>
              </div>
              <div
                ref="editor"
                class="org-agreements__content-editor"
                contenteditable="true"
                role="textbox"
                aria-multiline="true"
                :aria-label="t('organizer.pages.agreements.content')"
                :data-placeholder="t('organizer.pages.agreements.editorPlaceholder')"
                :dir="'auto'"
                @input="syncFromEditor"
              ></div>
            </div>
            <small v-if="contentInvalid" class="org-agreements__error" role="alert">{{ t('organizer.pages.agreements.contentRequired') }}</small>
          </div>

          <label class="org-agreements__required">
            <input v-model="agreement.required" type="checkbox" @change="previewAccepted = false; markTouched()">
            <span class="org-agreements__check" aria-hidden="true"><svg class="org-icon"><use href="#org-check" /></svg></span>
            <span><strong>{{ t('organizer.pages.agreements.required') }}</strong><small>{{ t('organizer.pages.agreements.requiredHelp') }}</small></span>
          </label>
        </div>

        <footer class="org-agreements__actions">
          <button class="org-button org-button--outline" type="button" @click="cancelChanges">{{ t('organizer.pages.agreements.cancel') }}</button>
          <button class="org-button org-button--gold" type="button" :disabled="saving" @click="saveAgreement">
            <svg v-if="!saving" class="org-icon" aria-hidden="true"><use href="#org-lock" /></svg>
            {{ saving ? t('organizer.pages.agreements.saving') : t('organizer.pages.agreements.save') }}
          </button>
        </footer>
      </section>

      <aside class="org-agreements__preview-panel org-panel">
        <header class="org-agreements__preview-heading">
          <svg class="org-icon org-gold" aria-hidden="true"><use href="#org-eye" /></svg>
          <div>
            <h2>{{ t('organizer.pages.agreements.preview') }}</h2>
            <p>{{ t('organizer.pages.agreements.previewHelp') }}</p>
          </div>
        </header>

        <article class="org-agreements__player-card" :dir="locale === 'ar' ? 'rtl' : 'ltr'">
          <h3>{{ agreement.title || t('organizer.pages.agreements.titleDefault') }}</h3>
          <p v-if="agreement.description" class="org-agreements__player-description">{{ agreement.description }}</p>
          <div v-if="previewContent" class="org-agreements__player-content" v-html="previewContent"></div>
          <p v-else class="org-agreements__preview-empty">{{ t('organizer.pages.agreements.previewEmpty') }}</p>

          <label v-if="agreement.required" class="org-agreements__acceptance">
            <input v-model="previewAccepted" type="checkbox">
            <span class="org-agreements__acceptance-box" aria-hidden="true"><svg class="org-icon"><use href="#org-check" /></svg></span>
            <span>{{ t('organizer.pages.agreements.acceptance') }}</span>
          </label>
          <button class="org-agreements__continue" type="button" :disabled="agreement.required && !previewAccepted" @click="handlePreviewContinue">
            {{ t('organizer.pages.agreements.continueRegistration') }}
            <svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg>
          </button>
        </article>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.org-agreements__heading { display: flex; align-items: end; justify-content: space-between; gap: 18px; margin-block-end: 19px; }
.org-agreements__heading h1 { margin: 0; font-size: clamp(25px, 2.4vw, 34px); font-weight: 780; letter-spacing: -.035em; }
.org-agreements__heading p { max-width: 720px; margin: 6px 0 0; color: var(--text-secondary); font-size: 13px; line-height: 1.55; }
.org-agreements__layout { display: grid; grid-template-columns: minmax(0, 1.24fr) minmax(320px, .96fr); align-items: stretch; gap: 14px; }
.org-agreements__editor-panel, .org-agreements__preview-panel { min-width: 0; overflow: hidden; }
.org-agreements__panel-heading { min-height: 55px; display: flex; align-items: center; justify-content: space-between; gap: 12px; border-block-end: 1px solid var(--border-subtle); padding: 10px 15px; }
.org-agreements__panel-heading h2, .org-agreements__preview-heading h2 { display: flex; align-items: center; gap: 9px; margin: 0; font-size: 15px; }
.org-agreements__panel-heading .org-icon { width: 16px; height: 16px; }
.org-agreements__fields { display: grid; gap: 14px; padding: 15px; }
.org-agreements__field { min-width: 0; display: grid; gap: 6px; color: var(--text-primary); font-size: 12px; font-weight: 680; }
.org-agreements__field > span { display: block; }
.org-agreements__field > span > b { color: var(--accent-text); }
.org-agreements__field > span > small { color: var(--text-secondary); font-size: inherit; font-weight: 450; }
.org-agreements__field input, .org-agreements__field textarea { width: 100%; border: 1px solid var(--border-strong); border-radius: 7px; padding: 9px 11px; color: var(--text-primary); background: var(--surface-1); font: inherit; font-size: 12px; font-weight: 450; }
.org-agreements__field input { min-height: 38px; }
.org-agreements__field textarea { min-height: 59px; resize: vertical; line-height: 1.5; }
.org-agreements__field input:focus, .org-agreements__field textarea:focus { border-color: var(--accent-primary); outline: 2px solid var(--focus-ring); outline-offset: 1px; }
.org-agreements__field [aria-invalid="true"], .org-agreements__rich-editor.is-invalid { border-color: var(--danger, #df7474); }
.org-agreements__rich-editor { overflow: hidden; border: 1px solid var(--border-strong); border-radius: 7px; background: var(--surface-1); }
.org-agreements__rich-editor:focus-within { border-color: var(--accent-primary); outline: 2px solid var(--focus-ring); outline-offset: 1px; }
.org-agreements__toolbar { min-height: 39px; display: flex; align-items: center; gap: 4px; border-block-end: 1px solid var(--border-subtle); padding: 4px 6px; background: var(--surface-2); }
.org-agreements__toolbar select, .org-agreements__toolbar button { min-width: 29px; height: 28px; display: inline-grid; place-items: center; border: 0; border-radius: 4px; color: var(--text-primary); background: transparent; font: inherit; font-size: 12px; cursor: pointer; }
.org-agreements__toolbar select { min-width: 110px; padding-inline: 7px; text-align: start; }
.org-agreements__toolbar select:hover, .org-agreements__toolbar button:hover { background: color-mix(in srgb, var(--accent-primary) 14%, var(--surface-2)); }
.org-agreements__toolbar button .org-icon { width: 15px; height: 15px; }
.org-agreements__toolbar-divider { width: 1px; height: 21px; margin-inline: 3px; background: var(--border-subtle); }
.org-agreements__toolbar-spacer { flex: 1; }
.org-agreements__content-editor { min-height: 286px; max-height: 390px; overflow: auto; padding: 13px 15px; color: var(--text-primary); font-size: 12px; font-weight: 450; line-height: 1.55; text-align: start; outline: 0; }
.org-agreements__content-editor:empty::before { color: var(--text-muted); content: attr(data-placeholder); pointer-events: none; }
.org-agreements__content-editor :deep(p) { margin: 0 0 8px; }
.org-agreements__content-editor :deep(h2), .org-agreements__content-editor :deep(h3) { margin: 12px 0 6px; font-size: 14px; font-weight: 750; }
.org-agreements__content-editor :deep(ul), .org-agreements__content-editor :deep(ol) { padding-inline-start: 22px; }
.org-agreements__error { color: var(--danger, #df7474); font-size: 11px; font-weight: 500; }
.org-agreements__required { display: flex; align-items: flex-start; gap: 10px; padding-block-start: 2px; cursor: pointer; }
.org-agreements__required > input, .org-agreements__acceptance > input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.org-agreements__check, .org-agreements__acceptance-box { width: 19px; height: 19px; flex: 0 0 19px; display: grid; place-items: center; border: 1px solid var(--border-strong); border-radius: 4px; color: transparent; background: var(--surface-1); }
.org-agreements__check .org-icon, .org-agreements__acceptance-box .org-icon { width: 13px; height: 13px; }
.org-agreements__required input:checked + .org-agreements__check, .org-agreements__acceptance input:checked + .org-agreements__acceptance-box { border-color: var(--accent-active); color: var(--on-accent); background: var(--accent-primary); }
.org-agreements__required input:focus-visible + .org-agreements__check, .org-agreements__acceptance input:focus-visible + .org-agreements__acceptance-box { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.org-agreements__required > span:last-child { display: grid; gap: 3px; }
.org-agreements__required strong { font-size: 12px; }
.org-agreements__required small { color: var(--text-secondary); font-size: 10px; line-height: 1.4; }
.org-agreements__actions { display: flex; justify-content: flex-end; gap: 9px; border-block-start: 1px solid var(--border-subtle); padding: 11px 15px; }
.org-agreements__actions .org-icon { width: 15px; height: 15px; }
.org-agreements__actions .org-button:disabled { opacity: .65; cursor: wait; }
.org-agreements__preview-panel { display: flex; flex-direction: column; gap: 14px; padding: 15px; }
.org-agreements__preview-heading { display: flex; align-items: flex-start; gap: 9px; }
.org-agreements__preview-heading > .org-icon { margin-block-start: 1px; }
.org-agreements__preview-heading h2 { font-size: 15px; }
.org-agreements__preview-heading p { margin: 4px 0 0; color: var(--text-secondary); font-size: 11px; line-height: 1.5; }
.org-agreements__player-card { flex: 1; display: flex; flex-direction: column; gap: 11px; border: 1px solid var(--border-subtle); border-radius: 8px; padding: 17px; background: var(--surface-2); text-align: start; }
.org-agreements__player-card h3 { margin: 0; font-size: 17px; font-weight: 770; line-height: 1.25; }
.org-agreements__player-description { margin: 0; padding-block-end: 10px; border-block-end: 1px solid var(--border-subtle); color: var(--text-secondary); font-size: 12px; line-height: 1.55; }
.org-agreements__player-content { min-height: 165px; max-height: 345px; overflow: auto; color: var(--text-primary); font-size: 12px; line-height: 1.6; }
.org-agreements__player-content :deep(p) { margin: 0 0 9px; }
.org-agreements__player-content :deep(h2), .org-agreements__player-content :deep(h3), .org-agreements__player-content :deep(h4) { margin: 13px 0 5px; font-size: 13px; font-weight: 760; }
.org-agreements__player-content :deep(ul), .org-agreements__player-content :deep(ol) { padding-inline-start: 23px; }
.org-agreements__player-content :deep(a) { color: var(--accent-active); text-decoration: underline; }
.org-agreements__preview-empty { min-height: 165px; display: grid; place-items: center; border-block: 1px dashed var(--border-subtle); margin: 0; padding: 14px; color: var(--text-secondary); font-size: 12px; text-align: center; }
.org-agreements__acceptance { display: flex; align-items: flex-start; gap: 10px; border: 1px solid var(--border-subtle); border-radius: 7px; padding: 11px; background: var(--surface-1); color: var(--text-primary); font-size: 11px; line-height: 1.45; cursor: pointer; }
.org-agreements__continue { width: 100%; min-height: 40px; display: flex; align-items: center; justify-content: center; gap: 9px; border: 1px solid var(--accent-border); border-radius: 7px; padding: 8px 12px; color: var(--on-accent); background: var(--accent-primary); font: inherit; font-size: 12px; font-weight: 750; cursor: pointer; }
.org-agreements__continue:disabled { border-color: var(--border-subtle); color: var(--text-muted); background: var(--surface-3, var(--surface-2)); cursor: not-allowed; }
.org-agreements__continue .org-icon { width: 16px; height: 16px; }
.org-agreements__loading { min-height: 40vh; display: grid; place-items: center; color: var(--text-secondary); font-size: 13px; }

@media (max-width: 980px) {
  .org-agreements__layout { grid-template-columns: minmax(0, 1fr); }
  .org-agreements__preview-panel { min-height: auto; }
}
@media (max-width: 600px) {
  .org-agreements { width: min(100% - 24px, 1740px); padding-block: 19px 34px; }
  .org-agreements__heading { margin-block-end: 14px; }
  .org-agreements__heading h1 { font-size: 25px; }
  .org-agreements__panel-heading { align-items: flex-start; flex-wrap: wrap; padding-inline: 12px; }
  .org-agreements__fields, .org-agreements__preview-panel { padding: 12px; }
  .org-agreements__toolbar { gap: 2px; padding-inline: 4px; }
  .org-agreements__toolbar select { min-width: 82px; }
  .org-agreements__content-editor { min-height: 250px; padding: 11px; }
  .org-agreements__actions { justify-content: stretch; padding-inline: 12px; }
  .org-agreements__actions .org-button { flex: 1; }
  .org-agreements__player-card { padding: 13px; }
}
</style>
