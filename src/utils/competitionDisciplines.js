export function gameTypesFromCatalog(items = []) {
  return [...new Set(items.map((item) => String(item?.gameType || '').trim()).filter(Boolean))];
}

export function disciplinesForGameType(items = [], gameType = '') {
  return items.filter((item) => item?.gameType === gameType);
}

export function isDisciplineSelectionSupported(gameType, discipline, items = [], {
  allowUnchangedExisting = false,
  originalGameType = '',
  originalDiscipline = '',
} = {}) {
  if (items.some((item) => item?.gameType === gameType && item?.name === discipline)) return true;
  return allowUnchangedExisting
    && gameType === originalGameType
    && discipline === originalDiscipline
    && Boolean(gameType && discipline);
}

export function omitUnchangedDisciplineFields(payload, selection = {}) {
  const result = { ...payload };
  if (selection.gameType === selection.originalGameType
    && selection.discipline === selection.originalDiscipline) {
    delete result.game_type;
    delete result.discipline;
  }
  return result;
}
