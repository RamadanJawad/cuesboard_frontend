import { ref } from 'vue';

export function useTimedNotice(duration = 2400) {
  const message = ref('');
  let timer;

  function showNotice(nextMessage) {
    message.value = nextMessage;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => { message.value = ''; }, duration);
  }

  return { message, showNotice };
}
