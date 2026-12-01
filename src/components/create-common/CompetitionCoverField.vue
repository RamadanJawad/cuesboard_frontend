<script setup>
import { ref } from 'vue';
import CroppedImage from '../common/CroppedImage.vue';
import ImageCropEditor from '../common/ImageCropEditor.vue';
import { DEFAULT_IMAGE_CROP, normalizeImageCrop } from '../../utils/imageCrop';
import { readImageFile } from '../../utils/readImageFile';

const props = defineProps({ cover: { type: String, default: '' }, crop: { type: Object, default: () => ({ ...DEFAULT_IMAGE_CROP }) }, alt: { type: String, default: '' }, serverError: { type: String, default: '' } });
const emit = defineEmits(['update:cover', 'update:crop', 'update:file', 'preview']);
const input = ref(null);
const editorOpen = ref(false);
const pendingSource = ref('');
const pendingCrop = ref({ ...DEFAULT_IMAGE_CROP });
const selectedFile = ref(null);
const error = ref('');

async function select(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
    error.value = 'Choose a JPG, JPEG, PNG, or WebP image up to 5 MB.';
    emit('preview', null);
    return;
  }
  selectedFile.value = file;
  try {
    pendingSource.value = await readImageFile(file);
    pendingCrop.value = normalizeImageCrop(props.crop);
    error.value = '';
    editorOpen.value = true;
    emit('preview', { src: pendingSource.value, crop: pendingCrop.value });
  } catch (cause) { error.value = cause.message || 'imageCrop.readError'; emit('preview', null); }
}
function preview(crop) { pendingCrop.value = normalizeImageCrop(crop); emit('preview', { src: pendingSource.value, crop: pendingCrop.value }); }
function cancel() { editorOpen.value = false; pendingSource.value = ''; selectedFile.value = null; emit('preview', null); }
function apply(crop) {
  emit('update:cover', pendingSource.value);
  emit('update:crop', normalizeImageCrop(crop));
  emit('update:file', selectedFile.value);
  error.value = '';
  cancel();
}
function open(event) { event.preventDefault(); event.stopPropagation(); input.value?.click(); }
function drop(event) { const files = event.dataTransfer?.files; if (files?.length) select({ target: { files, value: '' } }); }
</script>

<template>
  <label class="ct-field ct-field--wide">
    <span>{{ $t('competitionFields.cover') }} <i>*</i></span>
    <span class="ct-upload" @dragover.prevent @drop.prevent="drop">
      <span><input ref="input" class="ct-image-file" type="file" accept="image/jpeg,image/png,image/webp" @click.stop @change="select"><svg class="ct-icon"><use href="#i-arrow" /></svg><b>{{ $t('createTournament.basic.upload') }}</b> {{ $t('createTournament.basic.drag') }}<small>JPG, JPEG, PNG, or WebP · Max 5 MB</small></span>
      <figure v-if="pendingSource || cover"><CroppedImage :src="pendingSource || cover" :crop="pendingSource ? pendingCrop : crop" :alt="alt" /><button type="button" @click="open">{{ $t('common.actions.changeImage') }}</button></figure>
      <figure v-else class="ct-upload__empty" aria-hidden="true"><svg class="ct-icon"><use href="#pe-camera" /></svg></figure>
    </span>
    <small v-if="error" class="ct-image-error" role="alert">{{ error }}</small>
    <small v-else-if="serverError" class="ct-image-error" role="alert">{{ serverError }}</small>
  </label>
  <ImageCropEditor v-if="editorOpen" :src="pendingSource" :initial-crop="crop" @preview="preview" @apply="apply" @cancel="cancel" />
</template>
