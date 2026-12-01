export function normalizeBilliardsRanking(value) {
  if (value == null || value === '') return null;
  const ranking = Number(value);
  return Number.isSafeInteger(ranking) && ranking >= 0 ? ranking : null;
}

export function formatBilliardsRanking(value, { prefix = true } = {}) {
  const ranking = normalizeBilliardsRanking(value);
  if (ranking == null) return '—';
  return prefix ? `#${ranking}` : String(ranking);
}
