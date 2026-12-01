<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { formatNotificationTime, notificationEventIcon, notificationIsRead } from '../../utils/notifications.js';

const props = defineProps({
  notification: { type: Object, required: true },
  compact: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
});
const emit = defineEmits(['select']);
const { locale, t } = useI18n();
const isRead = computed(() => notificationIsRead(props.notification));
const icon = computed(() => notificationEventIcon(props.notification.type));
const time = computed(() => formatNotificationTime(props.notification.created_at, locale.value === 'ar' ? 'ar-OM' : 'en-OM'));
const titleLabel = computed(() => props.notification.title || t('notifications.untitled'));
</script>

<template>
  <button
    class="notification-item"
    :class="{ 'notification-item--compact': compact, 'notification-item--unread': !isRead }"
    type="button"
    :disabled="disabled"
    :aria-label="[titleLabel, notification.body, time, t(isRead ? 'notifications.read' : 'notifications.unread')].filter(Boolean).join('. ')"
    @click="emit('select', notification)"
  >
    <span class="notification-item__icon" aria-hidden="true"><svg><use :href="`#${icon}`" /></svg></span>
    <span class="notification-item__copy">
      <span class="notification-item__heading">
        <strong dir="auto">{{ titleLabel }}</strong>
        <span v-if="time" class="notification-item__time" dir="auto">{{ time }}</span>
      </span>
      <span class="notification-item__body" dir="auto">{{ notification.body }}</span>
    </span>
    <span v-if="!isRead" class="notification-item__unread-dot" :aria-label="t('notifications.unread')"></span>
  </button>
</template>

<style scoped>
.notification-item { display: flex; width: 100%; min-width: 0; align-items: flex-start; gap: 12px; border: 0; border-radius: 12px; padding: 13px 11px; background: transparent; color: var(--text-secondary); font: inherit; text-align: start; cursor: pointer; transition: background .15s ease, color .15s ease; }
.notification-item:hover { background: var(--surface-2); }
.notification-item:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: -2px; }
.notification-item--unread { background: color-mix(in srgb, var(--accent-primary) 5.5%, var(--surface-1)); }
.notification-item--unread:hover { background: color-mix(in srgb, var(--accent-primary) 9%, var(--surface-1)); }
.notification-item:disabled { cursor: wait; opacity: .68; }
.notification-item__icon { display: grid; width: 36px; height: 36px; flex: 0 0 36px; place-items: center; border: 1px solid color-mix(in srgb, var(--accent-primary) 20%, var(--border-subtle)); border-radius: 12px; background: color-mix(in srgb, var(--accent-primary) 8%, var(--surface-1)); color: var(--accent-text); }
.notification-item__icon svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.notification-item__copy { display: grid; min-width: 0; flex: 1; gap: 5px; }
.notification-item__heading { display: flex; min-width: 0; align-items: baseline; justify-content: space-between; gap: 9px; }
.notification-item__heading strong { min-width: 0; overflow: hidden; color: var(--text-primary); font-size: 12px; font-weight: 650; line-height: 1.45; text-overflow: ellipsis; }
.notification-item--unread .notification-item__heading strong { font-weight: 800; }
.notification-item__time { flex: 0 0 auto; color: var(--text-muted); font-size: 10px; line-height: 1.4; white-space: nowrap; }
.notification-item__body { display: -webkit-box; overflow: hidden; color: var(--text-secondary); font-size: 11px; line-height: 1.5; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
.notification-item__unread-dot { width: 7px; height: 7px; flex: 0 0 7px; align-self: center; border-radius: 50%; background: var(--accent-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-primary) 10%, transparent); }
.notification-item--compact { gap: 10px; padding: 12px 9px; }
.notification-item--compact .notification-item__icon { width: 33px; height: 33px; flex-basis: 33px; border-radius: 11px; }
.notification-item--compact .notification-item__body { -webkit-line-clamp: 2; }
html[dir="rtl"] .notification-item__heading { flex-direction: row; }
@media (max-width: 480px) {
  .notification-item { gap: 9px; padding: 12px 8px; }
  .notification-item__heading { align-items: flex-start; flex-direction: column; gap: 2px; }
  .notification-item__time { font-size: 10px; }
}
</style>
