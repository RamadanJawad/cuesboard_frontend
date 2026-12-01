export const LIVE_ROSTER_REQUIRED_ERROR_CODE = 'DIRECT_PLAYER_ENROLLMENT_LIVE_API_REQUIRED';

export function liveRosterRequiredError() {
  const error = new Error('Direct player enrollment requires the live competition API.');
  error.code = LIVE_ROSTER_REQUIRED_ERROR_CODE;
  return error;
}

export function hasRosterChanges(rosterChanges = {}) {
  return (Array.isArray(rosterChanges.playerIdsToAdd) && rosterChanges.playerIdsToAdd.length > 0)
    || (Array.isArray(rosterChanges.playerIdsToRemove) && rosterChanges.playerIdsToRemove.length > 0)
    || (Array.isArray(rosterChanges.playerNamesToAdd) && rosterChanges.playerNamesToAdd.length > 0);
}

export function normalizePlayerIds(playersOrIds = []) {
  const seen = new Set();
  return (Array.isArray(playersOrIds) ? playersOrIds : [])
    .map((item) => item && typeof item === 'object' ? (item.id ?? item.playerId) : item)
    .filter((id) => id !== undefined && id !== null && String(id).trim() !== '')
    .filter((id) => {
      const key = String(id);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function toggleSelectedPlayer(players = [], player) {
  if (player?.id == null) return Array.isArray(players) ? players : [];
  const current = Array.isArray(players) ? players : [];
  const selected = current.some((item) => String(item?.id) === String(player.id));
  if (selected) return current.filter((item) => String(item?.id) !== String(player.id));
  return [...current, { id: player.id, name: player.name || player.full_name || '', image: player.image || '' }];
}

export function removeSelectedPlayer(players = [], playerId) {
  return (Array.isArray(players) ? players : []).filter((item) => String(item?.id) !== String(playerId));
}

export function calculateRosterDiff(originalPlayers = [], selectedPlayers = []) {
  const originalIds = normalizePlayerIds(originalPlayers);
  const selectedExisting = (Array.isArray(selectedPlayers) ? selectedPlayers : [])
    .filter((player) => player?.kind !== 'new' && (player?.id ?? player?.playerId) != null);
  const selectedIds = normalizePlayerIds(selectedExisting);
  const originalSet = new Set(originalIds.map(String));
  const selectedSet = new Set(selectedIds.map(String));
  const playerNamesToAdd = (Array.isArray(selectedPlayers) ? selectedPlayers : [])
    .filter((player) => player?.kind === 'new' || (player && (player.id ?? player.playerId) == null))
    .map((player) => String(player?.name ?? '').trim())
    .filter(Boolean);
  return {
    playerIdsToAdd: selectedIds.filter((id) => !originalSet.has(String(id))),
    playerIdsToRemove: originalIds.filter((id) => !selectedSet.has(String(id))),
    playerNamesToAdd,
  };
}

export function canEditCompetitionRoster(lifecycle = {}) {
  return lifecycle.processStatus === 'waiting_registration'
    && lifecycle.isMatchGenerated === false
    && Number(lifecycle.generatedMatchCount) === 0;
}

export function resultingRosterCount(originalPlayers = [], selectedPlayers = []) {
  return Array.isArray(selectedPlayers) ? selectedPlayers.length : 0;
}

const MAX_PLAYER_NAME_LENGTH = 255;
const MAX_PLAYER_NAMES_PER_REQUEST = 100;

export function normalizeCompetitionPlayerName(value) {
  const rawName = String(value ?? '');
  if (/[\p{Cc}]/u.test(rawName)) return { valid: false, reason: 'control', name: rawName };
  const name = rawName.replace(/\s+/gu, ' ').trim();
  if (!name) return { valid: false, reason: 'required', name: '' };
  if ([...name].length > MAX_PLAYER_NAME_LENGTH) return { valid: false, reason: 'length', name };
  return { valid: true, reason: '', name };
}

export function normalizeCompetitionPlayerNames(playerNames = []) {
  if (!Array.isArray(playerNames)) return [];
  if (playerNames.length > MAX_PLAYER_NAMES_PER_REQUEST) {
    throw new Error(`A maximum of ${MAX_PLAYER_NAMES_PER_REQUEST} new players can be added at once.`);
  }
  return playerNames.map((item) => {
    const normalized = normalizeCompetitionPlayerName(item?.name ?? item);
    if (!normalized.valid) throw new Error('Each player name must contain 1 to 255 characters and no control characters.');
    return normalized.name;
  });
}

let localTagSequence = 0;

export function createLocalPlayerTag(name) {
  const normalized = normalizeCompetitionPlayerName(name);
  if (!normalized.valid) return null;
  const randomKey = globalThis.crypto?.randomUUID?.();
  localTagSequence += 1;
  return {
    clientKey: randomKey || `local-player-${Date.now()}-${localTagSequence}`,
    name: normalized.name,
    kind: 'new',
  };
}

export function normalizeCompetitionParticipants(participants = []) {
  return (Array.isArray(participants) ? participants : []).reduce((rows, participant, index) => {
    const playerId = participant?.player_id ?? participant?.id ?? participant?.player?.id;
    const name = String(participant?.name ?? participant?.full_name ?? participant?.player?.name ?? participant?.player?.full_name ?? '').trim();
    if (playerId == null || !name) return rows;
    rows.push({
      clientKey: `existing-${playerId}-${index}`,
      id: playerId,
      playerId,
      name,
      image: participant?.image ?? participant?.player?.image ?? '',
      isPlaceholder: participant?.is_placeholder === true || participant?.is_placeholder === 1 || participant?.is_placeholder === '1',
      kind: 'existing',
    });
    return rows;
  }, []);
}

export { MAX_PLAYER_NAME_LENGTH, MAX_PLAYER_NAMES_PER_REQUEST };
