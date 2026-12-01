import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { notificationRoute } from '../utils/notifications.js';

export function useNotificationActions({ close = () => {}, onReadError = () => {} } = {}) {
  const store = useStore();
  const router = useRouter();
  const user = computed(() => store.getters['auth/currentUser']);

  async function openNotification(notification) {
    try {
      await store.dispatch('notifications/markOneRead', notification.id);
    } catch (error) {
      onReadError(error);
      return false;
    }
    close();
    const destination = notificationRoute(notification, user.value) || { name: 'notifications' };
    try {
      await router.push(destination);
    } catch {
      // A deleted or unavailable destination remains readable from Notifications.
    }
    return true;
  }

  return { openNotification };
}
