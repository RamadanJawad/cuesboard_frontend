export function normalizeCompetitionApiFieldName(field) {
  return String(field || '')
    .trim()
    .replace(/\[(\d+)\]/g, '.$1')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/\.+/g, '.')
    .replace(/^\.|\.$/g, '')
    .toLowerCase();
}

function stringMessages(value) {
  const values = Array.isArray(value) ? value : [value];
  return values
    .filter((message) => typeof message === 'string')
    .map((message) => message.trim())
    .filter(Boolean);
}

function addError(errors, field, messages) {
  const key = normalizeCompetitionApiFieldName(field);
  const value = messages.join(' · ');
  if (!key || !value) return;
  errors[key] = errors[key] ? `${errors[key]} · ${value}` : value;
}

/** Normalize the API's field/message list and Laravel's keyed validation errors. */
export function normalizeCompetitionApiValidationError(error) {
  const payload = error?.payload ?? error?.response?.data ?? error ?? {};
  const isValidationError = Number(error?.status) === 422 || Number(payload?.code) === 422;
  if (!isValidationError) return null;

  const errors = {};
  if (Array.isArray(payload.errors)) {
    payload.errors.forEach((entry) => {
      if (!entry || typeof entry !== 'object') return;
      addError(errors, entry.field, stringMessages(entry.msg ?? entry.message));
    });
  } else if (payload.errors && typeof payload.errors === 'object') {
    Object.entries(payload.errors).forEach(([field, messages]) => {
      addError(errors, field, stringMessages(messages));
    });
  }

  const firstField = Object.keys(errors)[0] || '';
  const fallbackMessage = firstField ? errors[firstField].split(' · ')[0] : '';
  const message = typeof payload.message === 'string' && payload.message.trim()
    ? payload.message.trim()
    : fallbackMessage || (typeof error?.message === 'string' && error.message !== '[object Object]' ? error.message : '');

  return { message, errors, firstField };
}
