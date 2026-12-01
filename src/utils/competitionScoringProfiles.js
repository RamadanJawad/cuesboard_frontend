import { RULESETS_BY_GAME_TYPE } from '../constants/competitionForm.js';

export function findCatalogDiscipline(catalog = [], gameType = '', discipline = '') {
  return catalog.find((item) => item?.gameType === gameType && item?.name === discipline) || null;
}

export function getDisciplineScoringProfile(catalog = [], game = {}) {
  return findCatalogDiscipline(catalog, game?.gameType, game?.discipline)?.scoringProfile
    || game?.scoringProfile
    || null;
}

export function getDisciplineRulesets(catalog = [], gameType = '', discipline = '') {
  const item = findCatalogDiscipline(catalog, gameType, discipline);
  return item?.ruleset ? [item.ruleset] : (RULESETS_BY_GAME_TYPE[gameType] || []);
}

export function defaultScoringOptions(profile) {
  if (profile?.result_entry !== 'manual_unit_points') return {};
  const rackVariant = profile.rack_variant || 'short_9_ball';
  return {
    ...(profile.rack_variant ? { rackVariant } : {}),
    unitTarget: Number(profile.unit_target) || (rackVariant === 'full_15_ball' ? 8 : 5),
  };
}

export function normalizeScoringOptions(profile, options) {
  const defaults = defaultScoringOptions(profile);
  if (profile?.result_entry !== 'manual_unit_points') return {};
  const rackVariant = profile.rack_variant
    ? (options?.rackVariant || options?.rack_variant || defaults.rackVariant)
    : undefined;
  const target = options?.unitTarget ?? options?.unit_target;
  return {
    ...(rackVariant ? { rackVariant } : {}),
    unitTarget: target == null || target === ''
      ? (rackVariant === 'full_15_ball' ? 8 : defaults.unitTarget)
      : Number(target),
  };
}

export function serializeScoringOptions(profile, options) {
  if (profile?.result_entry !== 'manual_unit_points') return undefined;
  const normalized = normalizeScoringOptions(profile, options);
  return {
    unit_target: normalized.unitTarget,
    ...(normalized.rackVariant ? { rack_variant: normalized.rackVariant } : {}),
  };
}

export function scoringOptionsForUpdate(profile, options, originalOptions) {
  const serialized = serializeScoringOptions(profile, options);
  if (!serialized) return originalOptions && Object.keys(originalOptions).length ? null : undefined;

  const original = originalOptions && Object.keys(originalOptions).length
    ? originalOptions
    : null;
  const normalizedOriginal = original
    ? {
      unit_target: Number(original.unit_target ?? original.unitTarget ?? defaultScoringOptions(profile).unitTarget),
      ...(profile?.rack_variant ? { rack_variant: original.rack_variant ?? original.rackVariant ?? defaultScoringOptions(profile).rackVariant } : {}),
    }
    : {
      unit_target: defaultScoringOptions(profile).unitTarget,
      ...(profile?.rack_variant ? { rack_variant: defaultScoringOptions(profile).rackVariant } : {}),
    };
  return JSON.stringify(serialized) === JSON.stringify(normalizedOriginal) && !original
    ? undefined
    : serialized;
}

export function scoringOptionsMatchProfile(profile, options = {}) {
  if (profile?.result_entry !== 'manual_unit_points') {
    return !options || Object.keys(options).length === 0;
  }
  const normalized = normalizeScoringOptions(profile, options);
  if (!Number.isInteger(normalized.unitTarget) || normalized.unitTarget < 1 || normalized.unitTarget > 1000) return false;
  return !profile?.rack_variant || ['short_9_ball', 'full_15_ball'].includes(normalized.rackVariant);
}

export function supportsSharedScoringProfile(profile) {
  return profile?.mode !== 'point_based'
    && profile?.mode !== 'timed_frame'
    && profile?.result_entry !== 'manual_unit_points';
}

export function manualResultCompletionAllowed(profile, scores, winnerIndex, {
  winningTarget = 0,
  unitTarget = 0,
  tieBreakSelected = false,
} = {}) {
  if (![0, 1].includes(winnerIndex)) return false;
  if (profile?.result_entry === 'manual_unit_winner') return true;
  if (!Array.isArray(scores) || scores.length !== 2 || scores.some((score) => score == null || score === '')) {
    return profile?.result_entry === 'manual_frame_points_or_winner';
  }
  const points = scores.map(Number);
  if (points.some((score) => !Number.isInteger(score) || score < 0)) return false;
  const winnerPoints = points[winnerIndex];
  const otherPoints = points[1 - winnerIndex];
  if (winnerPoints === otherPoints) {
    return profile?.mode === 'timed_frame'
      && Boolean(profile?.tie_break)
      && tieBreakSelected === profile.tie_break;
  }
  if (winnerPoints < otherPoints) return false;
  if (profile?.mode === 'point_based' && winnerPoints < Number(winningTarget)) return false;
  if (profile?.result_entry === 'manual_unit_points' && winnerPoints < Number(unitTarget)) return false;
  return true;
}
