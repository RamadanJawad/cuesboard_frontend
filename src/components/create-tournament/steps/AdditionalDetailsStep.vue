<script setup>
import CompetitionSocialLinks from '../../create-common/CompetitionSocialLinks.vue';
import CompetitionRulesField from '../../create-common/CompetitionRulesField.vue';
import { isQuickCreateFieldExcluded } from '../../../utils/tournamentCreationMode.js';

const props = defineProps({ draft: { type: Object, required: true }, errors: { type: Object, default: () => ({}) }, creationMode: { type: String, default: 'normal' }, stepNumber: { type: Number, default: 5 }, totalSteps: { type: Number, default: 6 } });
const emit = defineEmits(['update']);
function addDocuments(event) {
  const files = [...(event.target.files || [])].filter((file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name));
  event.target.value = '';
  const additions = files.map((file, index) => ({ id: `document_${Date.now()}_${index}`, name: file.name, size: `${(file.size / (1024 * 1024)).toFixed(1)} MB`, url: URL.createObjectURL(file), file }));
  if (additions.length) emit('update', { section: 'additional', key: 'documents', value: [...(props.draft.additional.documents || []), ...additions] });
}
function removeDocument(id) {
  const document = (props.draft.additional.documents || []).find((item) => item.id === id);
  if (document?.url?.startsWith('blob:')) URL.revokeObjectURL(document.url);
  emit('update', { section: 'additional', key: 'documents', value: (props.draft.additional.documents || []).filter((item) => item.id !== id) });
}
</script>

<template>
  <section class="ct-form-section">
    <header>
      <div>
        <h2>{{ $t('createTournament.steps.additional') }}</h2>
        <p>{{ $t('createTournament.additional.subtitle') }}</p>
      </div>
      <small>{{ $t('createTournament.stepOf', { step: stepNumber, total: totalSteps }) }}</small>
    </header>

    <div class="ct-additional-fields">
      <CompetitionRulesField v-if="!isQuickCreateFieldExcluded('additional', 'rules', creationMode)" :model-value="draft.additional.rules" @update:model-value="$emit('update', { section: 'additional', key: 'rules', value: $event })" />
      <label v-if="creationMode !== 'quick'" class="ct-field ct-additional-field--4">
        <span>{{ $t('competitionFields.streamUrl') }}</span>
        <input type="url" :value="draft.additional.streamUrl" @input="$emit('update', { section: 'additional', key: 'streamUrl', value: $event.target.value })">
      </label>
      <label v-if="creationMode !== 'quick'" class="ct-field ct-additional-field--4">
        <span>{{ $t('competitionFields.supportContact') }} <i>*</i></span>
        <input :value="draft.additional.supportContact" @input="$emit('update', { section: 'additional', key: 'supportContact', value: $event.target.value })">
      </label>
      <label v-if="creationMode !== 'quick'" class="ct-field ct-additional-field--4"><span>{{ $t('competitionFields.contactEmail') }} <i>*</i></span><input type="email" :value="draft.additional.contactEmail" @input="$emit('update', { section: 'additional', key: 'contactEmail', value: $event.target.value })"></label>
      <label v-if="creationMode !== 'quick'" class="ct-field ct-additional-field--4"><span>{{ $t('competitionFields.whatsapp') }}</span><input type="tel" inputmode="tel" autocomplete="tel" :value="draft.additional.whatsapp" @input="$emit('update', { section: 'additional', key: 'whatsapp', value: $event.target.value })"></label>
      <label v-if="creationMode !== 'quick'" class="ct-field ct-additional-field--4">
        <span>{{ $t('competitionFields.dressType') }} <i>*</i></span>
        <input type="text" :value="draft.additional.dressType" @input="$emit('update', { section: 'additional', key: 'dressType', value: $event.target.value })">
      </label>
      <label v-if="!isQuickCreateFieldExcluded('additional', 'welcomeMessage', creationMode)" class="ct-field ct-field--wide ct-field--textarea"><span>{{ $t('competitionFields.welcomeMessage') }} <i>*</i></span><textarea maxlength="10000" :value="draft.additional.welcomeMessage" @input="$emit('update', { section: 'additional', key: 'welcomeMessage', value: $event.target.value })"></textarea><small>{{ draft.additional.welcomeMessage.length }}/10000</small></label>
      <label class="ct-field ct-field--textarea ct-additional-field--full">
        <span>{{ $t('createTournament.additional.organizerNotes') }}</span>
        <small class="ct-additional-fields__help">{{ $t('createTournament.additional.organizerNotesHelp') }}</small>
        <textarea maxlength="500" :value="draft.additional.organizerNotes" @input="$emit('update', { section: 'additional', key: 'organizerNotes', value: $event.target.value })"></textarea>
        <small>{{ draft.additional.organizerNotes.length }}/500</small>
      </label>
      <label v-if="creationMode !== 'quick'" class="ct-field ct-field--wide ct-field--textarea ct-additional-field--rules">
        <span>{{ $t('competitionFields.refundPolicy') }} <i>*</i></span>
        <textarea maxlength="10000" :value="draft.additional.refundPolicy" @input="$emit('update', { section: 'additional', key: 'refundPolicy', value: $event.target.value })"></textarea>
        <small>{{ draft.additional.refundPolicy.length }}/10000</small>
      </label>
      <div class="ct-field ct-additional-field--full"><span>{{ $t('competitionFields.socialLinks') }}</span><CompetitionSocialLinks :model-value="draft.additional.socialLinks" @update:model-value="$emit('update',{section:'additional',key:'socialLinks',value:$event})" /></div>
      <section v-if="creationMode !== 'quick'" class="ct-document-upload ct-additional-field--full" :aria-label="$t('competitionFields.documents')">
        <header class="ct-document-upload__heading">
          <span class="ct-document-upload__heading-icon" aria-hidden="true"><svg class="ct-icon"><use href="#org-document" /></svg></span>
          <span class="ct-document-upload__heading-copy">
            <strong>{{ $t('competitionFields.documents') }}</strong>
            <small>{{ $t('createTournament.additional.documentsHelp') }}</small>
          </span>
          <span v-if="draft.additional.documents.length" class="ct-document-upload__count">{{ $t('createTournament.additional.documentsCount', { count: draft.additional.documents.length }) }}</span>
        </header>

        <label class="ct-document-upload__dropzone">
          <input class="ct-image-file" type="file" accept="application/pdf,.pdf" multiple @change="addDocuments">
          <span class="ct-document-upload__file-icon" aria-hidden="true"><svg class="ct-icon"><use href="#org-document" /></svg></span>
          <strong>{{ $t('createTournament.additional.documentsPrompt') }}</strong>
          <small>{{ $t('createTournament.additional.documentsHelp') }}</small>
          <span class="ct-document-upload__button">{{ $t('createTournament.additional.chooseFiles') }}</span>
        </label>

        <ul v-if="draft.additional.documents.length" class="ct-document-list">
          <li v-for="document in draft.additional.documents" :key="document.id">
            <span class="ct-document-list__icon" aria-hidden="true"><svg class="ct-icon"><use href="#org-document" /></svg></span>
            <span class="ct-document-list__details">
              <strong :title="document.name">{{ document.name }}</strong>
              <small>{{ document.size }} · PDF</small>
            </span>
            <button class="ct-document-list__remove" type="button" :aria-label="`${$t('common.actions.remove')} ${document.name}`" @click="removeDocument(document.id)">
              <svg class="ct-icon" aria-hidden="true"><use href="#org-trash" /></svg>
              <span>{{ $t('common.actions.remove') }}</span>
            </button>
          </li>
        </ul>
      </section>
    </div>
  </section>
</template>
