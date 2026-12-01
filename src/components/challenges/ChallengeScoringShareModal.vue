<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { challengesService } from '../../services/modules/challenges.service.js';
import { generateScoringQrDataUrl } from '../../utils/scoringQrCode.js';

const props = defineProps({
  challengeId: { type: [String, Number], required: true },
  completed: { type: Boolean, default: false },
});
const emit = defineEmits(['close']);
const { locale } = useI18n();
const isArabic = computed(() => String(locale.value || '').toLowerCase().startsWith('ar'));
const tr = (en, ar) => isArabic.value ? ar : en;

const loading = ref(true);
const stateAvailable = ref(false);
const busy = ref(false);
const error = ref('');
const notice = ref('');
const access = ref(null);
const shareUrl = ref('');
const qrDataUrl = ref('');
const qrError = ref('');
const copied = ref(false);
const confirmAction = ref('');
const dialog = ref(null);
let qrRequest = 0;
let copiedTimer = null;

const accessState = computed(() => {
  if (props.completed) return 'unavailable';
  if (access.value?.active) return 'active';
  if (access.value && access.value.revoked_at) return 'revoked';
  if (access.value) return 'inactive';
  return 'unknown';
});
const stateLabel = computed(() => ({
  active: tr('Active', 'نشط'),
  revoked: tr('Revoked', 'ملغي'),
  unavailable: tr('Unavailable · Challenge ended', 'غير متاح · انتهى التحدي'),
  inactive: tr('Not active', 'غير نشط'),
  unknown: tr('Access status unavailable', 'حالة الوصول غير متاحة'),
}[accessState.value]));

watch(shareUrl, async (url) => {
  const request = ++qrRequest;
  qrDataUrl.value = '';
  qrError.value = '';
  if (!url) return;
  try {
    const generated = await generateScoringQrDataUrl(url);
    if (request === qrRequest && shareUrl.value === url) qrDataUrl.value = generated;
  } catch {
    if (request === qrRequest) qrError.value = tr('The QR code could not be generated. The link is still available to copy.', 'تعذر إنشاء رمز QR. لا يزال بإمكانك نسخ الرابط.');
  }
}, { immediate: true });

function messageFromError(caught, fallback) {
  const values = [caught?.payload?.errors, caught?.payload?.message, caught?.message];
  for (const value of values) {
    if (typeof value === 'string' && value.trim() && value !== '[object Object]') return value;
    if (Array.isArray(value)) {
      const strings = value.flat(Infinity).filter((item) => typeof item === 'string' && item.trim());
      if (strings.length) return strings.join(' ');
    }
    if (value && typeof value === 'object') {
      const nested = Object.values(value).flat(Infinity).find((item) => typeof item === 'string' && item.trim());
      if (nested) return nested;
    }
  }
  return fallback;
}

async function loadState() {
  if (props.completed) {
    access.value = { active: false };
    loading.value = false;
    return;
  }
  loading.value = true;
  error.value = '';
  try {
    access.value = await challengesService.getScoringAccess(props.challengeId);
    shareUrl.value = '';
    stateAvailable.value = true;
  } catch (caught) {
    stateAvailable.value = false;
    error.value = messageFromError(caught, tr('Unable to load Challenge scoring access.', 'تعذر تحميل صلاحية تسجيل التحدي.'));
  } finally {
    loading.value = false;
  }
}

async function issueLink(action) {
  if (busy.value || props.completed) return;
  busy.value = true;
  error.value = '';
  notice.value = '';
  copied.value = false;
  try {
    const result = action === 'regenerate'
      ? await challengesService.regenerateScoringAccess(props.challengeId)
      : await challengesService.generateScoringAccess(props.challengeId);
    access.value = result;
    shareUrl.value = typeof result.url === 'string' ? result.url : '';
    if (!shareUrl.value) {
      throw new Error(tr('The server did not return a share link.', 'لم يُعِد الخادم رابط المشاركة.'));
    }
    notice.value = action === 'regenerate'
      ? tr('A new link is ready. The previous link no longer works.', 'الرابط الجديد جاهز. لم يعد الرابط السابق يعمل.')
      : tr('Challenge scoring link generated.', 'تم إنشاء رابط تسجيل التحدي.');
  } catch (caught) {
    if (caught?.status === 409 && action === 'generate') {
      shareUrl.value = '';
      access.value = { ...(access.value || {}), active: true };
      error.value = tr('A link is already active, but its original URL cannot be retrieved. Regenerate to create a new link.', 'يوجد رابط تسجيل نشط للتحدي، لكن لا يمكن استرجاع رابطه الأصلي. أعد إنشاء الرابط لإصدار رابط جديد.');
    } else {
      error.value = messageFromError(caught, tr('Unable to create the Challenge scoring link.', 'تعذر إنشاء رابط تسجيل التحدي.'));
    }
  } finally {
    busy.value = false;
    confirmAction.value = '';
  }
}

async function revokeAccess() {
  if (busy.value || props.completed) return;
  busy.value = true;
  error.value = '';
  notice.value = '';
  try {
    access.value = await challengesService.revokeScoringAccess(props.challengeId);
    shareUrl.value = '';
    qrDataUrl.value = '';
    copied.value = false;
    notice.value = tr('Challenge scoring access revoked.', 'تم إلغاء صلاحية تسجيل التحدي.');
  } catch (caught) {
    error.value = messageFromError(caught, tr('Unable to revoke Challenge scoring access.', 'تعذر إلغاء صلاحية تسجيل التحدي.'));
  } finally {
    busy.value = false;
    confirmAction.value = '';
  }
}

async function copyLink() {
  if (!shareUrl.value) return;
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable.');
    await navigator.clipboard.writeText(shareUrl.value);
    copied.value = true;
    notice.value = tr('Link copied.', 'تم نسخ الرابط.');
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => { copied.value = false; }, 2600);
  } catch {
    error.value = tr('Clipboard access is unavailable. Select and copy the link manually.', 'تعذر استخدام الحافظة. حدّد الرابط وانسخه يدويًا.');
  }
}

function close() {
  if (busy.value) return;
  if (confirmAction.value) {
    confirmAction.value = '';
    return;
  }
  emit('close');
}

function onKeydown(event) {
  if (event.key === 'Escape') {
    event.preventDefault();
    close();
  }
}

onMounted(async () => {
  window.addEventListener('keydown', onKeydown);
  await nextTick();
  dialog.value?.focus();
  await loadState();
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  clearTimeout(copiedTimer);
});
</script>

<template>
  <div class="share-modal-layer" :dir="isArabic ? 'rtl' : 'ltr'" @click.self="close">
    <section ref="dialog" class="share-modal" role="dialog" aria-modal="true" tabindex="-1" aria-labelledby="share-modal-title">
      <header class="share-modal__header">
        <div>
          <h2 id="share-modal-title">{{ tr('Share Challenge Scoring', 'مشاركة صلاحية التسجيل') }}</h2>
          <p>{{ tr('Allow someone else to update this Challenge’s score.', 'اسمح لشخص آخر بتحديث نتيجة هذا التحدي.') }}</p>
        </div>
        <button type="button" class="share-modal__close" :aria-label="tr('Close', 'إغلاق')" @click="close">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
      </header>

      <div class="share-modal__body">
        <div class="share-modal__access" :class="'is-' + accessState" role="status">
          <span class="share-modal__status-mark" aria-hidden="true"></span>
          <strong>{{ stateLabel }}</strong>
        </div>

        <section v-if="loading" class="share-modal__loading" role="status">{{ tr('Loading access status…', 'جارٍ تحميل حالة الوصول…') }}</section>
        <section v-else-if="props.completed" class="share-modal__unavailable" role="status">
          {{ tr('This Challenge has ended. Its scoring access is unavailable.', 'انتهى التحدي. صلاحية التسجيل غير متاحة.') }}
        </section>
        <template v-else>
          <p v-if="access?.active && !shareUrl" class="share-modal__limitation">
            {{ tr('Challenge scoring access is active, but the original link cannot be retrieved. Regenerate the link to issue a new URL; the previous link will stop working.', 'صلاحية تسجيل التحدي نشطة، لكن لا يمكن استرجاع الرابط الأصلي. أعد إنشاء الرابط لإصدار رابط جديد، وسيتوقف الرابط السابق عن العمل.') }}
          </p>
          <div v-if="shareUrl" class="share-modal__share-content">
            <div class="share-modal__qr-wrap">
              <img v-if="qrDataUrl" class="share-modal__qr" :src="qrDataUrl" :alt="tr('QR code for Challenge scoring access', 'رمز QR لرابط تسجيل التحدي')">
              <div v-else class="share-modal__qr-pending" role="status">{{ qrError || tr('Generating QR code…', 'جارٍ إنشاء رمز QR…') }}</div>
            </div>
            <label class="share-modal__link-label" for="challenge-score-share-link">{{ tr('Challenge scoring link', 'رابط تسجيل التحدي') }}</label>
            <div class="share-modal__link-row">
              <input id="challenge-score-share-link" :value="shareUrl" readonly dir="ltr" spellcheck="false" @focus="$event.target.select()">
              <button type="button" class="share-modal__copy" @click="copyLink">
                <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>
                {{ copied ? tr('Copied', 'تم النسخ') : tr('Copy Link', 'نسخ الرابط') }}
              </button>
            </div>
          </div>
          <p class="share-modal__description">
            {{ tr('Anyone with this link can update this Challenge’s score while it remains in progress. The creator can revoke or regenerate access.', 'يمكن لأي شخص يملك هذا الرابط تحديث نتيجة التحدي ما دام قيد التقدم. يستطيع المنشئ إلغاء الصلاحية أو إصدار رابط جديد.') }}
          </p>
        </template>

        <p v-if="error" class="share-modal__message share-modal__message--error" role="alert">{{ error }}</p>
        <p v-if="notice" class="share-modal__message" role="status">{{ notice }}</p>
      </div>

      <footer class="share-modal__footer">
        <template v-if="!loading && !props.completed">
          <button
            v-if="stateAvailable && !access?.active && !shareUrl"
            type="button"
            class="share-modal__primary"
            :disabled="busy"
            @click="issueLink('generate')"
          >{{ busy ? tr('Generating…', 'جارٍ الإنشاء…') : tr('Generate Link', 'إنشاء رابط') }}</button>
          <button
            v-if="stateAvailable && access?.active"
            type="button"
            class="share-modal__quiet"
            :disabled="busy"
            @click="confirmAction = 'revoke'"
          >{{ tr('Revoke Access', 'إلغاء الصلاحية') }}</button>
          <button
            v-if="stateAvailable && access?.active"
            type="button"
            class="share-modal__primary"
            :disabled="busy"
            @click="confirmAction = 'regenerate'"
          >{{ tr('Regenerate Link', 'إعادة إنشاء الرابط') }}</button>
          <button
            v-if="!stateAvailable && !loading"
            type="button"
            class="share-modal__quiet"
            :disabled="busy"
            @click="loadState"
          >{{ tr('Retry', 'إعادة المحاولة') }}</button>
        </template>
        <button type="button" class="share-modal__dismiss" :disabled="busy" @click="close">{{ tr('Close', 'إغلاق') }}</button>
      </footer>

      <div v-if="confirmAction" class="share-confirm-layer" role="presentation" @click.self="confirmAction = ''">
        <section class="share-confirm" role="alertdialog" aria-modal="true" aria-labelledby="share-confirm-title" aria-describedby="share-confirm-description">
          <h3 id="share-confirm-title">{{ confirmAction === 'revoke' ? tr('Revoke scoring access?', 'إلغاء صلاحية التسجيل؟') : tr('Regenerate scoring link?', 'إعادة إنشاء رابط تسجيل التحدي؟') }}</h3>
          <p id="share-confirm-description">
            {{ confirmAction === 'revoke'
              ? tr('Anyone using the current link will no longer be able to update this Challenge.', 'لن يتمكن مستخدمو الرابط الحالي من تحديث هذا التحدي.')
              : tr('The previous link will stop working as soon as the new link is issued.', 'سيتوقف الرابط السابق عن العمل فور إصدار الرابط الجديد.') }}
          </p>
          <div class="share-confirm__actions">
            <button type="button" class="share-modal__dismiss" :disabled="busy" @click="confirmAction = ''">{{ tr('Cancel', 'إلغاء') }}</button>
            <button
              type="button"
              :class="confirmAction === 'revoke' ? 'share-modal__danger' : 'share-modal__primary'"
              :disabled="busy"
              @click="confirmAction === 'revoke' ? revokeAccess() : issueLink('regenerate')"
            >{{ busy ? tr('Working…', 'جارٍ التنفيذ…') : confirmAction === 'revoke' ? tr('Revoke Access', 'إلغاء الصلاحية') : tr('Regenerate Link', 'إعادة إنشاء الرابط') }}</button>
          </div>
        </section>
      </div>
    </section>
  </div>
</template>

<style scoped>
.share-modal-layer { position:fixed; z-index:10020; inset:0; display:grid; place-items:center; overflow:auto; padding:20px; background:rgba(4,8,10,.72); backdrop-filter:blur(8px); }
.share-modal { position:relative; width:min(100%,620px); max-height:min(92dvh,900px); overflow:auto; border:1px solid var(--surface-edge,var(--border-subtle)); border-radius:18px; color:var(--text-primary); background:linear-gradient(150deg,color-mix(in srgb,var(--ambient-brand,transparent) 48%,transparent),transparent 54%),var(--surface-glass,var(--surface-1)); box-shadow:var(--shadow-lg); outline:none; }
.share-modal__header { display:flex; align-items:flex-start; justify-content:space-between; gap:16px; padding:24px 26px 18px; border-bottom:1px solid var(--border-subtle); }
.share-modal__header h2 { margin:0; font-family:Inter,ui-sans-serif,system-ui,sans-serif; font-size:21px; font-weight:750; line-height:1.25; }
.share-modal__header p { margin:7px 0 0; color:var(--text-secondary); font-size:13px; line-height:1.5; }
.share-modal__close { display:grid; width:38px; height:38px; flex:none; place-items:center; border:1px solid var(--border-subtle); border-radius:9px; color:var(--text-secondary); background:var(--surface-1); cursor:pointer; }
.share-modal__close svg { width:18px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; }
.share-modal__body { display:grid; gap:15px; padding:20px 26px; }
.share-modal__access { display:flex; align-items:center; gap:9px; color:var(--text-secondary); font-size:12px; font-weight:700; }
.share-modal__status-mark { width:9px; height:9px; border-radius:50%; background:var(--text-muted); }
.share-modal__access.is-active .share-modal__status-mark { background:var(--success,var(--accent-primary)); }
.share-modal__access.is-revoked .share-modal__status-mark,.share-modal__access.is-unavailable .share-modal__status-mark { background:var(--danger,var(--text-muted)); }
.share-modal__access.is-active { color:var(--success,var(--text-secondary)); }
.share-modal__loading,.share-modal__unavailable { border:1px solid var(--border-subtle); border-radius:10px; padding:13px; color:var(--text-secondary); background:var(--surface-1); font-size:13px; }
.share-modal__limitation { margin:0; border-inline-start:3px solid var(--accent-primary); padding:3px 11px; color:var(--text-secondary); font-size:12px; line-height:1.55; }
.share-modal__share-content { display:grid; gap:9px; }
.share-modal__qr-wrap { display:grid; min-height:216px; place-items:center; border:1px solid var(--border-subtle); border-radius:12px; padding:12px; background:var(--surface-1); }
.share-modal__qr { display:block; width:min(100%,208px); height:auto; image-rendering:pixelated; }
.share-modal__qr-pending { color:var(--text-muted); font-size:12px; text-align:center; }
.share-modal__link-label { margin-top:5px; color:var(--text-secondary); font-size:12px; font-weight:700; }
.share-modal__link-row { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:8px; }
.share-modal__link-row input { width:100%; min-width:0; min-height:44px; border:1px solid var(--border-strong); border-radius:8px; padding:0 11px; color:var(--text-primary); background:var(--surface-1); font:12px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace; }
.share-modal__copy,.share-modal__primary,.share-modal__quiet,.share-modal__danger,.share-modal__dismiss { display:inline-flex; min-height:44px; align-items:center; justify-content:center; gap:8px; border:1px solid transparent; border-radius:9px; padding:0 15px; color:var(--text-primary); background:var(--surface-2); font:650 13px/1.2 Inter,ui-sans-serif,system-ui,sans-serif; cursor:pointer; }
.share-modal__copy { color:var(--text-on-accent,var(--on-accent)); background:var(--accent-primary); white-space:nowrap; }
.share-modal__copy svg { width:16px; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; }
.share-modal__description { margin:0; color:var(--text-muted); font-size:12px; line-height:1.55; }
.share-modal__message { margin:0; border-radius:8px; padding:10px 12px; color:var(--success,var(--text-secondary)); background:var(--success-soft,var(--surface-1)); font-size:12px; line-height:1.5; }
.share-modal__message--error { color:var(--danger,var(--text-primary)); background:var(--danger-soft,var(--surface-1)); }
.share-modal__footer { display:flex; flex-wrap:wrap; gap:8px; padding:16px 26px 22px; border-top:1px solid var(--border-subtle); }
.share-modal__primary { color:var(--text-on-accent,var(--on-accent)); background:var(--accent-primary); }
.share-modal__quiet { border-color:var(--border-strong); color:var(--text-secondary); background:transparent; }
.share-modal__danger { color:var(--text-on-danger,#fff); background:var(--danger,var(--live,#a52a36)); }
.share-modal__dismiss { margin-inline-start:auto; border-color:var(--border-subtle); }
.share-modal__footer button:disabled,.share-confirm button:disabled { cursor:wait; opacity:.58; }
.share-confirm-layer { position:fixed; z-index:2; inset:0; display:grid; place-items:center; padding:16px; background:rgba(4,8,10,.68); }
.share-confirm { width:min(100%,430px); border:1px solid var(--border-strong); border-radius:14px; padding:22px; color:var(--text-primary); background:var(--surface-1); box-shadow:var(--shadow-lg); }
.share-confirm h3 { margin:0; font-family:Inter,ui-sans-serif,system-ui,sans-serif; font-size:17px; line-height:1.35; }
.share-confirm p { margin:10px 0 20px; color:var(--text-secondary); font-size:13px; line-height:1.5; }
.share-confirm__actions { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:8px; }
@media(max-width:560px) {
  .share-modal-layer { align-items:end; padding:8px; }
  .share-modal { width:100%; max-height:94dvh; border-radius:16px 16px 10px 10px; }
  .share-modal__header { padding:19px 18px 14px; }
  .share-modal__header h2 { font-size:18px; }
  .share-modal__body { gap:12px; padding:16px 18px; }
  .share-modal__qr-wrap { min-height:192px; }
  .share-modal__qr { width:min(100%,180px); }
  .share-modal__footer { padding:14px 18px 18px; }
  .share-modal__link-row { grid-template-columns:minmax(0,1fr); }
  .share-modal__copy { min-height:48px; }
  .share-modal__footer button { flex:1; }
}

.share-modal { background:var(--surface-1); border-radius:22px; }
.share-modal__header { padding:26px 28px 20px; }
.share-modal__header h2 { font-size:22px; font-weight:650; letter-spacing:-.025em; }
.share-modal__body { padding:22px 28px; gap:18px; }
.share-modal__qr-wrap { background:var(--bg-elevated); border-color:var(--border-subtle); padding:20px; border-radius:16px; }
.share-modal__qr { border-radius:8px; }
.share-modal__footer { padding:18px 28px 24px; background:var(--surface-2); }
.share-modal__close:focus-visible,.share-modal button:focus-visible,.share-modal input:focus-visible { outline:2px solid var(--focus-ring); outline-offset:3px; }
@media(max-width:560px) { .share-modal__header,.share-modal__body { padding:18px; } .share-modal__footer { padding:16px 18px; } }

.share-modal { --text-primary:var(--scoring-arena-ivory); --text-secondary:var(--scoring-arena-muted); --text-muted:#CFB7BF; --surface-1:var(--scoring-arena-darker); --surface-2:var(--scoring-arena-main); --border-subtle:color-mix(in srgb,var(--scoring-arena-edge) 45%,transparent); --border-strong:var(--scoring-arena-edge); --scoring-edge:var(--scoring-arena-edge); --accent-primary:var(--scoring-arena-support); --accent-border:var(--scoring-arena-edge); --on-accent:var(--scoring-arena-ivory); color:var(--text-primary); background:var(--scoring-arena-modal); border-color:var(--scoring-arena-edge); box-shadow:inset 0 1px 0 color-mix(in srgb, var(--scoring-arena-gold) 33%, transparent),0 24px 70px #0008; }
.share-modal__copy,.share-modal__primary { color:var(--scoring-arena-ivory); background:var(--scoring-arena-button); border-color:var(--scoring-arena-edge); }
.share-modal__copy:hover,.share-modal__primary:hover { background:var(--scoring-arena-button-hover); }
.share-modal__close:focus-visible,.share-modal button:focus-visible,.share-modal input:focus-visible { outline:2px solid var(--scoring-arena-gold); outline-offset:3px; }
.share-modal__header h2 { font-family:Georgia,'Times New Roman',serif; }
.share-modal__qr-wrap { background:#fff; }
.share-modal__footer { background:var(--scoring-arena-darker); }
.share-confirm { --text-primary:var(--scoring-arena-ivory); --text-secondary:var(--scoring-arena-muted); --surface-1:var(--scoring-arena-darker); color:var(--scoring-arena-ivory); background:var(--scoring-arena-confirm); border-color:var(--scoring-arena-edge); }
</style>
