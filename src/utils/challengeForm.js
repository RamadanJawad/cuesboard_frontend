import { defaultScoringOptions, serializeScoringOptions } from './competitionScoringProfiles.js';
import { createUuid } from './organizerScoreActions.js';

export const CHALLENGE_DISCIPLINE_IDS = Object.freeze([1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12]);
const supportedDisciplineIds = new Set(CHALLENGE_DISCIPLINE_IDS);

export function supportedChallengeDisciplines(catalog = []) {
  return (Array.isArray(catalog) ? catalog : []).filter((item) => supportedDisciplineIds.has(Number(item?.id)));
}

export function validateChallengeCreateForm({
  playerProfileId,
  player2Id,
  discipline,
  scoringProfile,
  winConditionType,
  value,
  breakFormat,
  unitTarget,
  rackVariant,
} = {}) {
  const supported = supportedDisciplineIds.has(Number(discipline?.id));
  if (!playerProfileId || !player2Id || !discipline || !supported || !['best_of', 'race_to'].includes(winConditionType)
    || !['winner_break', 'alternate_break'].includes(breakFormat)) return 'required';
  if (String(playerProfileId) === String(player2Id)) return 'self';
  const numericValue = Number(value);
  if (!Number.isSafeInteger(numericValue) || numericValue < 1) return 'positive';
  if (winConditionType === 'best_of' && numericValue % 2 !== 1) return 'odd';
  if (scoringProfile?.result_entry === 'manual_unit_points') {
    const target = Number(unitTarget);
    if (!Number.isInteger(target) || target < 1 || target > 1000) return 'target';
    if (discipline.name === 'Bank Pool' && !['short_9_ball', 'full_15_ball'].includes(rackVariant)) return 'variant';
  }
  return '';
}

export function buildChallengeCreatePayload({
  player2Id,
  discipline,
  scoringProfile,
  winConditionType,
  value,
  breakFormat,
  unitTarget,
  rackVariant,
} = {}, keyFactory = createUuid) {
  const numericValue = Number(value);
  const payload = {
    player_2_id: Number(player2Id),
    discipline: discipline?.name,
    win_condition_type: winConditionType,
    ...(winConditionType === 'best_of' ? { best_of: numericValue } : { race_to: numericValue }),
    break_format: breakFormat,
    idempotency_key: keyFactory(),
  };
  const defaults = defaultScoringOptions(scoringProfile);
  const defaultTarget = discipline?.name === 'Bank Pool' && rackVariant === 'full_15_ball'
    ? 8
    : defaults.unitTarget;
  const options = serializeScoringOptions(scoringProfile, {
    unitTarget: unitTarget ?? defaultTarget,
    rackVariant: rackVariant || defaults.rackVariant,
  });
  if (options) payload.scoring_options = options;
  return payload;
}
