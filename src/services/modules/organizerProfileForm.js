export function organizerProfileForm(changes) {
  const form = new FormData();
  const fields = {
    _method: 'PUT',
    country_id: changes.countryId,
    name: changes.name,
    email: changes.email,
    phone: changes.phone,
    established_at: changes.establishedAt,
  };
  Object.entries(fields).forEach(([key, value]) => form.append(key, value == null ? '' : String(value)));
  if (Object.prototype.hasOwnProperty.call(changes, 'timezone')) {
    // Laravel's ConvertEmptyStringsToNull middleware turns an explicit clear into null.
    form.append('timezone', changes.timezone == null ? '' : String(changes.timezone));
  }
  if (typeof File !== 'undefined' && changes.logoFile instanceof File) form.append('logo', changes.logoFile);
  return form;
}
