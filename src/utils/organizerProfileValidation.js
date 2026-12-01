export function organizerTimezoneValidationMessage(error) {
  const errors = error?.payload?.errors;
  if (Array.isArray(errors)) {
    return errors.filter((item) => item?.field === 'timezone')
      .flatMap((item) => [item?.msg ?? item?.message])
      .find((message) => typeof message === 'string' && message.trim()) || '';
  }
  const messages = errors?.timezone;
  if (Array.isArray(messages)) return messages.find((message) => typeof message === 'string' && message.trim()) || '';
  return typeof messages === 'string' ? messages : '';
}
