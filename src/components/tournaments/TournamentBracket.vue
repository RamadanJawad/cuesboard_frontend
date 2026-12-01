<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import OrganizerMatchActionsMenu from '../organizer/OrganizerMatchActionsMenu.vue';

const props = defineProps({
  bracket: { type: Object, default: null },
  embedded: { type: Boolean, default: false },
  scoreOverrides: { type: Object, default: () => ({}) },
  matchActions: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['schedule', 'set-score', 'continue', 'view']);
const { t } = useI18n();

function matchActionLabel(match, player) {
  return t('bracketControls.playerMatchActions', {
    player: player?.name || player?.full_name || '',
    number: match?.matchNumber ?? Number(match?.position || 0) + 1,
  });
}

function displayPlayerScore(match, playerIndex, player) {
  const score = props.scoreOverrides?.[String(match.id)]?.[`player_${playerIndex + 1}`];
  return score ?? player?.score ?? '—';
}

function isByeSlot(match, player, playerIndex) {
  if (player?.isBye) return true;
  if (player || playerIndex !== 1) return false;

  if (match?.isPlayer2Bye || match?.is_player_2_bye || match?.status === 'bye') return true;

  // Public match rows can omit the explicit bye flag. A winner-only result with
  // one assigned player and that player recorded as winner is still a bye slot.
  if (match?.resultType !== 'winner_only') return false;
  const players = match?.players || [match?.player1, match?.player2];
  const assignedPlayers = players.filter((entry) => entry && !entry.isBye);
  if (assignedPlayers.length !== 1) return false;

  const [winner] = assignedPlayers;
  return Boolean(winner.winner || (match?.winnerId != null && String(winner.id) === String(match.winnerId)));
}

function playerCountryCode(player) {
  const country = player?.country;
  const value = (country && typeof country === 'object'
    ? country.iso2 || country.code || country.country_code
    : '')
    || player?.countryCode
    || player?.country_code
    || (typeof country === 'string' && /^[a-z]{2}$/i.test(country) ? country : '');
  const code = String(value || '').trim().toLowerCase();
  return /^[a-z]{2}$/.test(code) ? code : '';
}

const CARD_WIDTH = 232;
const CARD_HEIGHT = 62;
const ROW_STEP = 82;
const COLUMN_GAP = 72;
const CANVAS_MARGIN = 38;
const HEADER_SPACE = 96;
const CHAMPION_MARK_WIDTH = 108;
const CHAMPION_MARK_HEIGHT = 78;
const CHAMPION_LABEL_GAP = 2;
const CHAMPION_LABEL_HEIGHT = 11;
const CHAMPION_MATCH_GAP = 8;
const CHAMPION_BADGE_HEIGHT = CHAMPION_MARK_HEIGHT + CHAMPION_LABEL_GAP + CHAMPION_LABEL_HEIGHT;
const MIN_ZOOM = 0.06;
const MAX_ZOOM = 2;
const fullscreenAvailable = typeof document !== 'undefined' && typeof document.documentElement?.requestFullscreen === 'function';
const bracketRootElement = ref(null);
const viewportElement = ref(null);
const canvasElement = ref(null);
const viewportSize = ref({ width: 0, height: 0 });
const zoom = ref(props.embedded ? 0.78 : 1);
const offset = ref({ x: 12, y: 8 });
const dragging = ref(false);
const isFullscreen = ref(false);
const activePointers = new Map();
let resizeObserver;
let fitOnResize = false;
let fullscreenRestoreView = null;

const groups = computed(() => {
  let sourceGroups = [];
  if (props.bracket?.groups?.length) {
    sourceGroups = props.bracket.groups;
  } else if (props.bracket?.rounds?.length) {
    sourceGroups = [{ id: 'single', title: '', bracketType: 'single', startColumn: 0, rounds: props.bracket.rounds }];
  } else {
    sourceGroups = props.bracket?.groups || [];
  }

  if (!sourceGroups.length) return [];
  if (eliminationType.value === 'double' || eliminationType.value === 'roundRobin') return sourceGroups;

  const bracketSize = Number(props.bracket?.bracketSize);
  const requiredRoundCount = Number.isFinite(bracketSize) && bracketSize > 2
    ? Math.ceil(Math.log2(bracketSize))
    : 0;
  if (!requiredRoundCount) return sourceGroups;

  return sourceGroups.map((group) => {
    if (!['single', 'winners'].includes(group.bracketType) || !group.rounds?.length) return group;

    const rounds = group.rounds.slice();
    const firstRoundMatchCount = rounds[0]?.matches?.length || 0;
    if (!firstRoundMatchCount) return group;

    // Keep the drawn bracket complete when persisted matches stop before a later round.
    // These blank progression slots are presentation-only and are never written back.
    while (rounds.length < requiredRoundCount) {
      const roundIndex = rounds.length;
      const matchCount = Math.max(1, Math.floor(bracketSize / (2 ** (roundIndex + 1))));
      const previousRound = rounds.at(-1);
      const centerFor = (match, position) => Number.isFinite(Number(match.layoutY))
        ? Number(match.layoutY)
        : HEADER_SPACE + (((position + 0.5) / Math.max(1, previousRound.matches.length)) * firstRoundMatchCount * ROW_STEP);
      const title = matchCount === 1 ? 'Final'
        : matchCount === 2 ? 'Semi Finals'
          : matchCount === 4 ? 'Quarter Finals' : `Round of ${matchCount * 2}`;
      rounds.push({
        id: `visual-${group.id}-round-${roundIndex + 1}`,
        title,
        date: '',
        roundIndex,
        bracketType: group.bracketType,
        isFinal: matchCount === 1,
        matches: Array.from({ length: matchCount }, (_, position) => ({
          id: `visual-${group.id}-round-${roundIndex + 1}-match-${position + 1}`,
          round: title,
          roundIndex,
          bracketType: group.bracketType,
          position,
          layoutY: [previousRound.matches[position * 2], previousRound.matches[(position * 2) + 1]]
            .filter(Boolean)
            .reduce((sum, match, feederIndex) => sum + centerFor(match, (position * 2) + feederIndex), 0)
            / Math.max(1, [previousRound.matches[position * 2], previousRound.matches[(position * 2) + 1]].filter(Boolean).length),
          players: [null, null],
          player1: null,
          player2: null,
          winnerId: null,
          nextMatchId: null,
          nextMatchSlot: null,
        })),
      });
    }

    return { ...group, rounds };
  });
});
const eliminationType = computed(() => props.bracket?.eliminationType || 'single');
const matchEntries = computed(() => groups.value.flatMap((group) => {
  return (group.rounds || []).flatMap((round, roundIndex) => round.matches.map((match, position) => ({
    group,
    round,
    roundIndex,
    position,
    match,
  })));
}));
const entryById = computed(() => new Map(matchEntries.value.map((entry) => [entry.match.id, entry])));
const columnCount = computed(() => Math.max(1, ...groups.value.map((group) => (group.startColumn || 0) + (group.rounds?.length || 1))));
const columnStep = computed(() => CARD_WIDTH + COLUMN_GAP);
const canvasWidth = computed(() => (CANVAS_MARGIN * 2) + (columnCount.value * columnStep.value) + (eliminationType.value === 'roundRobin' ? 0 : 104));
const winnersRoundSize = computed(() => groups.value.find((group) => group.bracketType === 'winners')?.rounds?.[0]?.matches.length || 0);
const losersRoundSize = computed(() => groups.value.find((group) => group.bracketType === 'losers')?.rounds?.[0]?.matches.length || 0);
const singleRoundSize = computed(() => groups.value.find((group) => group.bracketType === 'single'
  || group.bracketType === 'roundRobin'
  || (eliminationType.value !== 'double' && group.bracketType === 'winners'))?.rounds?.[0]?.matches.length || 0);
const winnersBaseTop = HEADER_SPACE;
const winnersSpan = computed(() => Math.max(1, winnersRoundSize.value) * ROW_STEP);
const losersBaseTop = computed(() => winnersBaseTop + (Math.max(0, winnersRoundSize.value - losersRoundSize.value) * ROW_STEP / 2));
const losersSpan = computed(() => Math.max(1, losersRoundSize.value) * ROW_STEP);
const canvasHeight = computed(() => {
  if (eliminationType.value === 'double') {
    const graph = props.bracket?.layout;
    if (graph?.rowCount) return Number(graph.headerSpace || HEADER_SPACE) + ((Number(graph.rowCount) - 1) * Number(graph.rowStep || ROW_STEP)) + CARD_HEIGHT + 72;
    return Math.max(winnersBaseTop + winnersSpan.value, losersBaseTop.value + losersSpan.value) + 72;
  }
  return HEADER_SPACE + (Math.max(1, singleRoundSize.value) * ROW_STEP) + 64;
});
const canvasTransform = computed(() => `translate3d(${offset.value.x}px, ${offset.value.y}px, 0) scale(${zoom.value})`);
const zoomPercent = computed(() => `${Math.round(zoom.value * 100)}%`);
const formatCaption = computed(() => {
  const format = String(props.bracket?.format || 'Single Elimination');
  const normalized = format.toLowerCase().replaceAll('_', ' ').trim();
  const key = normalized.includes('double') ? 'doubleElimination'
    : normalized.includes('round robin') ? 'roundRobin'
      : normalized.includes('single') ? 'singleElimination' : '';
  return key ? t(`formOptions.${key}`) : format;
});
const configKey = computed(() => `${props.bracket?.bracketSize || ''}|${eliminationType.value}|${groups.value.map((group) => group.rounds?.length || 0).join(',')}`);

function groupBaseTop(group) {
  if (eliminationType.value === 'double') return Number(props.bracket?.layout?.headerSpace || HEADER_SPACE);
  if (group.bracketType === 'losers') return losersBaseTop.value;
  return HEADER_SPACE;
}

function roundHeaderTop(group) {
  const top = groupBaseTop(group);
  return eliminationType.value === 'double' ? top - 42 : top - HEADER_SPACE;
}

function roundColumn(group, roundIndex) {
  if (group.bracketType === 'winners') {
    return (group.startColumn || 0) + roundIndex;
  }
  if (group.bracketType === 'losers') {
    return (group.startColumn || 0) + (group.rounds.length - roundIndex - 1);
  }
  return (group.startColumn || 0) + roundIndex;
}

function isTerminalMatch(match, round) {
  return Boolean(match?.isTerminal || round?.isFinal || /^(winners|losers) final$/i.test(String(round?.title || '').trim()));
}

function groupTitleLeft(group) {
  const firstColumn = roundColumn(group, 0);
  const lastColumn = roundColumn(group, Math.max(0, group.rounds.length - 1));
  return CANVAS_MARGIN + (((firstColumn + lastColumn) / 2) * columnStep.value) + (CARD_WIDTH / 2);
}

function matchLeft(match) {
  const entry = entryById.value.get(match.id);
  if (!entry) return CANVAS_MARGIN;
  return CANVAS_MARGIN + (roundColumn(entry.group, entry.roundIndex) * columnStep.value);
}

function matchTop(match) {
  if (Number.isFinite(Number(match.layoutY))) return Number(match.layoutY) - (CARD_HEIGHT / 2);
  const entry = entryById.value.get(match.id);
  if (!entry) return HEADER_SPACE;
  const roundMatches = entry.round.matches.length;
  const firstRoundCount = Math.max(1, entry.group.rounds?.[0]?.matches.length || roundMatches);
  const center = groupBaseTop(entry.group) + (((entry.position + 0.5) / Math.max(1, roundMatches)) * firstRoundCount * ROW_STEP);
  return center - (CARD_HEIGHT / 2);
}

function matchCenter(match) {
  return matchTop(match) + (CARD_HEIGHT / 2);
}

const championMatch = computed(() => {
  if (eliminationType.value === 'double') return null;
  const group = groups.value.find((item) => item.bracketType === 'single')
    || groups.value.find((item) => item.bracketType === 'winners');
  const finalRound = group?.rounds?.at(-1);
  const isChampionRound = finalRound?.isFinal
    || /^(?:final|winners final|losers final)$/i.test(String(finalRound?.title || '').trim())
    || finalRound?.matches?.some((match) => isTerminalMatch(match, finalRound));
  if (!isChampionRound) return null;
  return finalRound.matches.find((match) => isTerminalMatch(match, finalRound)) || finalRound.matches.at(-1) || null;
});
const championLeft = computed(() => championMatch.value
  ? matchLeft(championMatch.value) + CARD_WIDTH + CHAMPION_MATCH_GAP
  : (canvasWidth.value - CHAMPION_MARK_WIDTH) / 2);
const championTop = computed(() => championMatch.value
  ? matchCenter(championMatch.value) - (CHAMPION_BADGE_HEIGHT / 2)
  : (canvasHeight.value - CHAMPION_BADGE_HEIGHT) / 2);
const doubleBracketOutcomes = computed(() => {
  if (eliminationType.value !== 'double') return [];
  return ['winners', 'losers'].map((side) => {
    const group = groups.value.find((item) => item.bracketType === side);
    const finalRound = group?.rounds?.at(-1);
    const match = finalRound?.matches?.find((item) => isTerminalMatch(item, finalRound)) || finalRound?.matches?.at(-1);
    const players = match?.players || [match?.player1, match?.player2];
    const winner = players.find((player) => player && !player.isBye && (
      player.winner || (match?.winnerId != null && String(player.id) === String(match.winnerId))
    ));
    const hasWinnerRecord = match?.winnerId != null || players.some((player) => player?.winner);
    return {
      side,
      name: winner?.name || winner?.full_name || '',
      statusKey: winner ? '' : hasWinnerRecord ? 'tournamentPublic.winnerNameUnavailable' : 'tournamentPublic.winnerPending',
    };
  });
});

const connectorPaths = computed(() => {
  const paths = [];
  const connectedWinnerSources = new Set();

  matchEntries.value.forEach(({ match }) => {
    const destinations = [
      { id: match.nextMatchId, kind: 'winner', slot: match.nextMatchSlot },
      { id: match.nextLoserMatchId, kind: 'loser', slot: match.nextLoserMatchSlot },
    ].filter((item) => item.id);

    destinations.forEach((destination) => {
      const target = entryById.value.get(destination.id)?.match;
      if (target) {
        paths.push(createConnector(match, target, destination.kind, destination.slot));
        if (destination.kind === 'winner') connectedWinnerSources.add(match.id);
      }
    });
  });

  if (eliminationType.value !== 'double' && eliminationType.value !== 'roundRobin') {
    groups.value.forEach((group) => {
      group.rounds?.slice(0, -1).forEach((round, roundIndex) => {
        const nextRound = group.rounds[roundIndex + 1];
        if (round.matches.length !== nextRound.matches.length * 2) return;
        round.matches.forEach((match, position) => {
          if (connectedWinnerSources.has(match.id)) return;
          const target = nextRound.matches[Math.floor(position / 2)];
          if (target) paths.push(createConnector(match, target, 'winner'));
        });
      });
    });
  }

  if (props.embedded && championMatch.value) {
    const sourceX = matchLeft(championMatch.value) + CARD_WIDTH;
    const targetX = championLeft.value;
    paths.push({
      id: 'champion-outcome',
      kind: 'winner',
      advanced: false,
      d: `M ${sourceX} ${matchCenter(championMatch.value)} H ${targetX}`,
    });
  }

  return paths;
});

function createConnector(source, target, kind, targetSlot = null) {
  const sourceLeft = matchLeft(source);
  const targetLeft = matchLeft(target);
  const flowsRight = targetLeft >= sourceLeft;
  const sourceEdge = flowsRight ? sourceLeft + CARD_WIDTH : sourceLeft;
  const targetEdge = flowsRight ? targetLeft : targetLeft + CARD_WIDTH;
  const startY = matchCenter(source);
  const endY = Number.isInteger(targetSlot)
    ? matchTop(target) + ((targetSlot + 0.5) * (CARD_HEIGHT / 2))
    : matchCenter(target);
  const joinX = flowsRight
    ? sourceEdge + Math.max(18, (targetEdge - sourceEdge) / 2)
    : targetEdge + Math.max(18, (sourceEdge - targetEdge) / 2);
  const winnerAdvanced = kind === 'winner' && Boolean(source.winnerId && target.players?.some((player) => player?.id === source.winnerId));
  return {
    id: `${source.id}-${kind}-${target.id}`,
    kind,
    advanced: winnerAdvanced,
    d: `M ${sourceEdge} ${startY} H ${joinX} V ${endY} H ${targetEdge}`,
  };
}

function initials(name = '') {
  return name.split(' ').filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}

function isLiveMatch(match) {
  return ['live', 'in_progress', 'inProgress'].includes(String(match?.status || ''));
}

function localizedGroupTitle(group) {
  if (group.bracketType === 'winners') return t('tournamentPublic.winnersBracket');
  if (group.bracketType === 'losers') return t('tournamentPublic.losersBracket');
  return group.title;
}

function localizedRoundTitle(round, group) {
  const title = String(round?.title || '');
  const eliminationRound = title.match(/^(?:Winners|Losers) Round (\d+)$/i);
  if (eliminationRound) return t('tournamentDesign.roundNumber', { number: eliminationRound[1] });
  const roundOf = title.match(/^Round of (\d+)$/i);
  if (roundOf) return t('bracketControls.roundOf', { count: roundOf[1] });
  if (/^quarter finals?$/i.test(title)) return t('organizer.pages.tournament.quarterfinal');
  if (/^semi finals?$/i.test(title)) return t('organizer.pages.tournament.semifinal');
  if (/^(?:winners|losers) final$/i.test(title) || /^final$/i.test(title)) return t('organizer.pages.tournament.final');
  if (group.bracketType === 'roundRobin' && /^Round (\d+)$/i.test(title)) {
    return t('tournamentDesign.roundNumber', { number: title.match(/\d+/)?.[0] });
  }
  return title;
}

function clampZoom(value) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
}

function zoomAt(value, anchorX = viewportSize.value.width / 2, anchorY = viewportSize.value.height / 2) {
  const nextZoom = clampZoom(value);
  if (nextZoom === zoom.value) return;
  const worldX = (anchorX - offset.value.x) / zoom.value;
  const worldY = (anchorY - offset.value.y) / zoom.value;
  offset.value = { x: anchorX - (worldX * nextZoom), y: anchorY - (worldY * nextZoom) };
  zoom.value = nextZoom;
  fitOnResize = false;
}

function zoomIn() { zoomAt(zoom.value * 1.2); }
function zoomOut() { zoomAt(zoom.value / 1.2); }

function fitBracket() {
  const width = viewportElement.value?.clientWidth || viewportSize.value.width;
  const height = viewportElement.value?.clientHeight || viewportSize.value.height;
  if (!width || !height) return;
  const nextZoom = clampZoom(Math.min((width - 28) / canvasWidth.value, (height - 28) / canvasHeight.value));
  zoom.value = nextZoom;
  offset.value = {
    x: (width - (canvasWidth.value * nextZoom)) / 2,
    y: (height - (canvasHeight.value * nextZoom)) / 2,
  };
  fitOnResize = true;
}

function resetView() {
  zoom.value = 1;
  offset.value = { x: 12, y: 8 };
  fitOnResize = false;
}

async function toggleFullscreen() {
  const root = bracketRootElement.value;
  if (!root || !fullscreenAvailable) return;

  if (document.fullscreenElement === root) {
    await document.exitFullscreen();
    return;
  }

  if (document.fullscreenElement) return;

  fullscreenRestoreView = {
    zoom: zoom.value,
    offset: { ...offset.value },
    fitOnResize,
  };

  try {
    await root.requestFullscreen();
  } catch {
    fullscreenRestoreView = null;
  }
}

function handleFullscreenChange() {
  isFullscreen.value = document.fullscreenElement === bracketRootElement.value;

  if (isFullscreen.value) {
    requestAnimationFrame(() => {
      updateViewport();
      fitBracket();
    });
    return;
  }

  if (!fullscreenRestoreView) return;
  const restoreView = fullscreenRestoreView;
  fullscreenRestoreView = null;
  fitOnResize = false;
  requestAnimationFrame(() => {
    updateViewport();
    zoom.value = restoreView.zoom;
    offset.value = restoreView.offset;
    fitOnResize = restoreView.fitOnResize;
  });
}

function localPoint(event) {
  const bounds = viewportElement.value?.getBoundingClientRect();
  return { x: event.clientX - (bounds?.left || 0), y: event.clientY - (bounds?.top || 0) };
}

function pointerDown(event) {
  if (event.button !== 0 || event.target.closest('button')) return;
  viewportElement.value?.setPointerCapture?.(event.pointerId);
  activePointers.set(event.pointerId, localPoint(event));
  dragging.value = true;
}

function pointerMove(event) {
  if (!activePointers.has(event.pointerId)) return;
  const previous = activePointers.get(event.pointerId);
  const current = localPoint(event);
  activePointers.set(event.pointerId, current);

  if (activePointers.size === 1) {
    offset.value = { x: offset.value.x + current.x - previous.x, y: offset.value.y + current.y - previous.y };
    fitOnResize = false;
    return;
  }

  const other = [...activePointers.entries()].find(([id]) => id !== event.pointerId)?.[1];
  if (!other) return;
  const oldMid = { x: (previous.x + other.x) / 2, y: (previous.y + other.y) / 2 };
  const newMid = { x: (current.x + other.x) / 2, y: (current.y + other.y) / 2 };
  const oldDistance = Math.hypot(previous.x - other.x, previous.y - other.y);
  const newDistance = Math.hypot(current.x - other.x, current.y - other.y);
  const nextZoom = clampZoom(zoom.value * (newDistance / Math.max(1, oldDistance)));
  const worldX = (oldMid.x - offset.value.x) / zoom.value;
  const worldY = (oldMid.y - offset.value.y) / zoom.value;
  offset.value = { x: newMid.x - (worldX * nextZoom), y: newMid.y - (worldY * nextZoom) };
  zoom.value = nextZoom;
  fitOnResize = false;
}

function pointerUp(event) {
  activePointers.delete(event.pointerId);
  if (activePointers.size < 2) dragging.value = activePointers.size === 1;
  if (activePointers.size === 1) {
    const [id, point] = [...activePointers.entries()][0];
    activePointers.set(id, point);
  }
  if (!activePointers.size) dragging.value = false;
}

function handleWheel(event) {
  const point = localPoint(event);
  if (event.ctrlKey || event.metaKey) {
    zoomAt(zoom.value * Math.exp(-event.deltaY * 0.002), point.x, point.y);
    return;
  }
  offset.value = { x: offset.value.x - event.deltaX, y: offset.value.y - event.deltaY };
  fitOnResize = false;
}

function handleKeydown(event) {
  const panKeys = {
    ArrowLeft: [28, 0], ArrowRight: [-28, 0], ArrowUp: [0, 28], ArrowDown: [0, -28],
  };
  if (panKeys[event.key]) {
    event.preventDefault();
    const [x, y] = panKeys[event.key];
    offset.value = { x: offset.value.x + x, y: offset.value.y + y };
  } else if (event.key === '+' || event.key === '=') zoomIn();
  else if (event.key === '-') zoomOut();
}

function updateViewport() {
  viewportSize.value = {
    width: viewportElement.value?.clientWidth || 0,
    height: viewportElement.value?.clientHeight || 0,
  };
  if (fitOnResize) fitBracket();
}

watch(configKey, () => {
  if (props.embedded || eliminationType.value === 'double') requestAnimationFrame(fitBracket);
  else resetView();
});

onMounted(() => {
  document.addEventListener('fullscreenchange', handleFullscreenChange);
  if (viewportElement.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(updateViewport);
    resizeObserver.observe(viewportElement.value);
    updateViewport();
    if (props.embedded || eliminationType.value === 'double') requestAnimationFrame(fitBracket);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  document.removeEventListener('fullscreenchange', handleFullscreenChange);
});
</script>

<template>
  <section v-if="groups.length" ref="bracketRootElement" class="tbracket app-container" :class="{ 'tbracket--embedded': embedded }" :aria-labelledby="embedded ? null : 'tbracket-title'" :aria-label="embedded ? t('bracketControls.bracketLabel') : null">
    <header class="tbracket__toolbar">
      <h2 v-if="!embedded" id="tbracket-title">{{ $t('tournaments.bracket.title') }}</h2>
      <span v-else class="tbracket__caption">{{ formatCaption }}</span>
      <div class="tbracket__controls" role="group" :aria-label="t('bracketControls.controlsLabel')">
        <button class="tbracket__control" type="button" :aria-label="t('bracketControls.zoomOut')" :title="t('bracketControls.zoomOut')" @click="zoomOut"><svg class="org-icon" aria-hidden="true"><use href="#org-zoom-out" /></svg></button>
        <span class="tbracket__zoom-level" aria-live="polite">{{ zoomPercent }}</span>
        <button class="tbracket__control" type="button" :aria-label="t('bracketControls.zoomIn')" :title="t('bracketControls.zoomIn')" @click="zoomIn"><svg class="org-icon" aria-hidden="true"><use href="#org-zoom-in" /></svg></button>
        <span class="tbracket__control-divider" aria-hidden="true"></span>
        <button class="tbracket__control tbracket__control--label" type="button" :aria-label="t('bracketControls.fit')" :title="t('bracketControls.fit')" @click="fitBracket"><svg class="org-icon" aria-hidden="true"><use href="#org-fit" /></svg><span>{{ t('bracketControls.fitShort') }}</span></button>
        <button class="tbracket__control" type="button" :aria-label="isFullscreen ? t('bracketControls.exitFullscreen') : t('bracketControls.showFullscreen')" :title="isFullscreen ? t('bracketControls.exitFullscreen') : t('bracketControls.showFullscreen')" :aria-pressed="isFullscreen" :disabled="!fullscreenAvailable" @click="toggleFullscreen"><svg class="org-icon" aria-hidden="true"><use :href="isFullscreen ? '#org-fullscreen-exit' : '#org-fullscreen'" /></svg></button>
        <button class="tbracket__control tbracket__control--label" type="button" :aria-label="t('bracketControls.reset')" :title="t('bracketControls.reset')" @click="resetView"><svg class="org-icon" aria-hidden="true"><use href="#org-reset" /></svg><span>{{ t('bracketControls.resetShort') }}</span></button>
      </div>
    </header>

    <p v-if="bracket?.warnings?.length" class="tbracket__data-warning" role="status">
      {{ t('bracketControls.graphWarning') }}
    </p>
    <section v-if="doubleBracketOutcomes.length" class="tbracket__double-outcomes" :aria-label="$t('tournamentPublic.doubleEliminationResults')">
      <article v-for="outcome in doubleBracketOutcomes" :key="outcome.side" class="tbracket__double-outcome">
        <small>{{ $t(outcome.side === 'winners' ? 'tournamentPublic.winnersBracketWinner' : 'tournamentPublic.losersBracketWinner') }}</small>
        <strong>{{ outcome.name || $t(outcome.statusKey) }}</strong>
      </article>
      <p>{{ $t('tournamentPublic.noGrandFinal') }}</p>
    </section>
    <div
      ref="viewportElement"
      class="tbracket__viewport"
      :class="{ 'is-panning': dragging }"
      role="application"
      :aria-label="t('bracketControls.canvasHelp')"
      tabindex="0"
      @pointerdown="pointerDown"
      @pointermove="pointerMove"
      @pointerup="pointerUp"
      @pointercancel="pointerUp"
      @lostpointercapture="pointerUp"
      @wheel.prevent="handleWheel"
      @keydown="handleKeydown"
    >
      <div
        ref="canvasElement"
        class="tbracket__canvas"
        :style="{ width: `${canvasWidth}px`, height: `${canvasHeight}px`, transform: canvasTransform }"
      >
        <svg class="tbracket__connectors" :viewBox="`0 0 ${canvasWidth} ${canvasHeight}`" aria-hidden="true" preserveAspectRatio="none">
          <path v-for="path in connectorPaths" :key="path.id" :class="[`is-${path.kind}`, { 'is-advanced': path.advanced }]" :d="path.d" />
        </svg>

        <template v-for="group in groups" :key="group.id">
          <div
            v-if="group.title"
          class="tbracket__group-title"
          :style="{ left: `${groupTitleLeft(group)}px`, top: `${groupBaseTop(group) - 68}px`, transform: 'translateX(-50%)' }"
            >{{ localizedGroupTitle(group) }}</div>
          <section v-for="(round, roundIndex) in group.rounds" :key="round.id || `${group.id}-${roundIndex}`" class="tbracket__round">
            <header
              class="tbracket__round-header"
              :style="{ left: `${CANVAS_MARGIN + (roundColumn(group, roundIndex) * columnStep)}px`, top: `${roundHeaderTop(group)}px`, width: `${CARD_WIDTH}px` }"
            >
              <h3>{{ localizedRoundTitle(round, group) }}</h3>
              <small>{{ round.date }}</small>
            </header>
            <article
              v-for="match in round.matches"
              :key="match.id"
              class="tbracket__match"
              :class="{
                'is-live': isLiveMatch(match),
                'is-final': match.isTerminal || round.isFinal || round.title === 'Final' || round.title === 'Losers Final',
                'is-complete': match.winnerId || match.players?.some((player) => player?.winner),
                'is-bye': match.status === 'bye',
              }"
              :style="{ left: `${matchLeft(match)}px`, top: `${matchTop(match)}px`, width: `${CARD_WIDTH}px`, height: `${CARD_HEIGHT}px` }"
              :aria-label="t('bracketControls.matchLabel', { round: localizedRoundTitle(round, group), number: match.matchNumber ?? Number(match.position ?? round.matches.indexOf(match)) + 1 })"
            >
              <span v-if="match.matchNumber != null" class="tbracket__match-number"><bdi dir="ltr">#{{ match.matchNumber }}</bdi></span>
              <span v-if="isLiveMatch(match)" class="tbracket__live">{{ $t('tournaments.bracket.live') }}</span>
              <template v-for="(player, playerIndex) in (match.players || [match.player1, match.player2])" :key="`${match.id}-${player?.id || playerIndex}`">
                <OrganizerMatchActionsMenu
                  v-if="player && !player.isBye && (player.name || player.id) && matchActions[String(match.id)]"
                  :can-schedule="matchActions[String(match.id)].canSchedule"
                  show-schedule
                  :schedule-disabled-reason="matchActions[String(match.id)].scheduleDisabledReason"
                  :can-set-score="matchActions[String(match.id)].canSetScore"
                  :show-set-score="matchActions[String(match.id)].showSetScore"
                  :set-score-disabled-reason="matchActions[String(match.id)].setScoreDisabledReason"
                  :can-continue="matchActions[String(match.id)].canContinue"
                  :can-view="matchActions[String(match.id)].canView"
                  :trigger-label="matchActionLabel(match, player)"
                  :trigger-class="{ 'tbracket__player-trigger': true, 'is-winner': player.winner || (match.winnerId != null && String(match.winnerId) === String(player.id)) }"
                  @schedule="emit('schedule', match.id)"
                  @set-score="emit('set-score', match.id)"
                  @continue="emit('continue', match.id)"
                  @view="emit('view', match.id)"
                >
                  <template #trigger>
                    <span v-if="player.seed" class="tbracket__seed">{{ player.seed }}</span>
                    <img v-if="player.image" :src="player.image" :alt="player.name" class="tbracket__avatar tbracket__avatar--image">
                    <span v-else class="tbracket__avatar" aria-hidden="true">{{ initials(player.name) }}</span>
                    <i v-if="playerCountryCode(player)" :class="['flag', `flag--${playerCountryCode(player)}`]" aria-hidden="true"></i>
                    <strong :title="player.name">{{ player.name }}</strong>
                    <b v-if="isTerminalMatch(match, round) && (player.winner || (match.winnerId != null && String(match.winnerId) === String(player.id)))" class="tbracket__winner-tag">{{ $t('tournamentPublic.winnerShort') }}</b>
                    <b v-else>{{ displayPlayerScore(match, playerIndex, player) }}</b>
                    <svg class="org-icon tbracket__action-dots" aria-hidden="true"><use href="#org-dots-vertical" /></svg>
                  </template>
                </OrganizerMatchActionsMenu>
                <div v-else class="tbracket__player" :class="{ 'is-winner': player?.winner || (match.winnerId != null && String(match.winnerId) === String(player?.id)), 'is-bye': player?.isBye }">
                  <template v-if="player && !player.isBye && (player.name || player.id)">
                    <span v-if="player.seed" class="tbracket__seed">{{ player.seed }}</span>
                    <img v-if="player.image" :src="player.image" :alt="player.name" class="tbracket__avatar tbracket__avatar--image">
                    <span v-else class="tbracket__avatar" aria-hidden="true">{{ initials(player.name) }}</span>
                    <i v-if="playerCountryCode(player)" :class="['flag', `flag--${playerCountryCode(player)}`]" aria-hidden="true"></i>
                    <strong :title="player.name">{{ player.name }}</strong>
                    <b v-if="isTerminalMatch(match, round) && (player.winner || (match.winnerId != null && String(match.winnerId) === String(player.id)))" class="tbracket__winner-tag">{{ $t('tournamentPublic.winnerShort') }}</b>
                    <b v-else>{{ displayPlayerScore(match, playerIndex, player) }}</b>
                  </template>
                  <span v-else-if="isByeSlot(match, player, playerIndex)" class="tbracket__bye">{{ t('organizer.pages.tournament.bye') }}</span>
                  <span v-else class="tbracket__empty-slot">—</span>
                </div>
              </template>
              <small v-if="match.resultType === 'winner_only' && !isTerminalMatch(match, round)" class="tbracket__result-label">{{ $t('tournamentPublic.winnerRecordedLabel') }}</small>
            </article>
          </section>
        </template>

        <div
          v-if="embedded && championMatch && eliminationType !== 'roundRobin' && eliminationType !== 'double'"
          class="tbracket__champion"
          :style="{ left: `${championLeft}px`, top: `${championTop}px` }"
          :aria-label="t('bracketControls.champion')"
        >
          <svg class="tbracket__champion-mark" viewBox="0 0 120 88" aria-hidden="true"><use href="#org-champion-cup" /></svg>
          <strong>{{ t('bracketControls.champion') }}</strong>
        </div>
      </div>
    </div>
  </section>

  <section v-else class="tbracket tbracket--empty app-container" aria-labelledby="tbracket-title">
    <h2 id="tbracket-title">{{ $t('tournaments.bracket.title') }}</h2>
    <p>{{ $t('common.status.unavailable') }}</p>
  </section>
</template>

<style scoped>
.tbracket {
  width: 100%;
  margin: 18px auto 26px;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  border-radius: 10px;
  background: var(--surface-1);
}

.tbracket__toolbar {
  min-height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 16px;
  border-bottom: 1px solid var(--border-subtle);
  background: var(--surface-1);
}

.tbracket__toolbar h2 {
  margin: 0;
  color: var(--accent-text);
  font-size: 13px;
  font-weight: 850;
  letter-spacing: .18em;
  text-transform: uppercase;
}

.tbracket__data-warning {
  margin: 0;
  padding: 9px 16px;
  border-bottom: 1px solid color-mix(in srgb, var(--warning, #e3b75e) 32%, var(--border-subtle));
  color: var(--text-secondary);
  background: color-mix(in srgb, var(--warning, #e3b75e) 7%, var(--surface-1));
  font-size: 12px;
}

.tbracket__double-outcomes {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
  padding: 12px 16px 10px;
  border-bottom: 1px solid var(--border-subtle);
  background: color-mix(in srgb, var(--surface-2) 38%, transparent);
}
.tbracket__double-outcome {
  display: grid;
  align-content: center;
  gap: 4px;
  min-width: 0;
  min-height: 56px;
  border-inline-start: 3px solid var(--accent-border);
  border-radius: 6px;
  padding: 8px 11px;
  background: color-mix(in srgb, var(--accent-primary) 6%, var(--surface-1));
}
.tbracket__double-outcome small { color: var(--text-secondary); font-size: 10px; font-weight: 700; }
.tbracket__double-outcome strong { overflow-wrap: anywhere; color: var(--accent-text); font-size: 14px; font-weight: 800; }
.tbracket__double-outcomes > p { grid-column: 1 / -1; margin: 0; color: var(--text-muted); font-size: 11px; }

.tbracket__caption {
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 10px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tbracket__controls {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
}

.tbracket__control {
  width: 30px;
  height: 30px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: 1px solid var(--border-subtle);
  border-radius: 5px;
  padding: 0;
  color: var(--text-secondary);
  background: var(--surface-2);
  cursor: pointer;
}

.tbracket__control:hover,
.tbracket__control:focus-visible { border-color: var(--accent-primary); color: var(--accent-bright); outline: none; }
.tbracket__control:disabled { cursor: not-allowed; opacity: .45; }
.tbracket__control .org-icon { width: 15px; height: 15px; }
.tbracket__control--label { width: auto; min-width: 52px; padding: 0 7px; font: inherit; font-size: 10px; }
.tbracket__zoom-level { min-width: 38px; color: var(--text-muted); font-size: 9px; font-variant-numeric: tabular-nums; text-align: center; }
.tbracket__control-divider { width: 1px; height: 20px; margin: 0 3px; background: var(--border-subtle); }

.tbracket__viewport {
  position: relative;
  width: 100%;
  height: clamp(420px, 68vh, 760px);
  overflow: hidden;
  background: var(--bg-base);
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.tbracket__viewport:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: -2px; }
.tbracket__viewport.is-panning { cursor: grabbing; }

.tbracket:fullscreen {
  box-sizing: border-box;
  display: flex;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  max-width: none;
  flex-direction: column;
  margin: 0;
  overflow: hidden;
  border: 0;
  border-radius: 0;
  background: var(--surface-1);
}

.tbracket:fullscreen::backdrop { background: var(--bg-base); }
.tbracket:fullscreen .tbracket__toolbar { flex: 0 0 auto; }
.tbracket:fullscreen .tbracket__viewport { height: auto; min-height: 0; flex: 1 1 auto; border-radius: 0; }

.tbracket__canvas {
  position: absolute;
  inset: 0 auto auto 0;
  transform-origin: top left;
  will-change: transform;
  background: linear-gradient(135deg, color-mix(in srgb, var(--surface-2) 28%, transparent), transparent 40%), var(--bg-base);
}

.tbracket__connectors { position: absolute; inset: 0; z-index: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.tbracket__connectors path { fill: none; stroke: color-mix(in srgb, var(--text-muted) 42%, transparent); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
.tbracket__connectors path.is-loser { stroke-dasharray: 4 4; }
.tbracket__connectors path.is-advanced { stroke: var(--accent-text); stroke-width: 2; }

.tbracket__group-title {
  position: absolute;
  z-index: 2;
  color: var(--accent-text);
  font-size: 11px;
  font-weight: 850;
  letter-spacing: .08em;
  text-transform: uppercase;
  white-space: nowrap;
}

.tbracket__round { position: static; }
.tbracket__round-header { position: absolute; z-index: 2; height: 40px; border-bottom: 1px solid var(--border-subtle); text-align: center; }
.tbracket__round-header h3 { overflow: hidden; margin: 0; color: var(--accent-text); font-size: 11px; font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }
.tbracket__round-header small { display: block; margin-top: 3px; color: var(--text-muted); font-size: 9px; }

.tbracket__match {
  position: absolute;
  z-index: 1;
  box-sizing: border-box;
  overflow: visible;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  background: color-mix(in srgb, var(--surface-2) 92%, transparent);
  box-shadow: 0 4px 12px rgba(0, 0, 0, .12);
}

.tbracket__match.is-final { border-color: color-mix(in srgb, var(--accent-border) 80%, var(--border-subtle)); background: color-mix(in srgb, var(--accent-primary) 5%, var(--surface-2)); }
.tbracket__match.is-live { border-color: var(--accent-border); }
.tbracket__match.is-bye { border-style: dashed; }
.tbracket__match-number { position: absolute; top: -16px; inset-inline-end: 8px; z-index: 2; color: var(--text-muted); font-size: 8px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: .02em; }
.tbracket__player { position: relative; height: 50%; display: grid; grid-template-columns: 22px 18px minmax(0, 1fr) auto; align-items: center; column-gap: 6px; padding: 0 8px; }
.tbracket__player + .tbracket__player { border-top: 1px solid var(--border-subtle); }
.tbracket :deep(.org-match-overflow) { width: 100%; height: 50%; display: block; }
.tbracket :deep(.tbracket__player-trigger) { position: relative; box-sizing: border-box; width: 100%; height: 100%; display: grid; grid-template-columns: 22px 18px minmax(0, 1fr) auto 12px; align-items: center; column-gap: 6px; border: 0; border-radius: 0; padding: 0 8px; color: inherit; background: transparent; text-align: start; }
.tbracket :deep(.org-match-overflow + .org-match-overflow), .tbracket :deep(.org-match-overflow + .tbracket__player), .tbracket :deep(.tbracket__player + .org-match-overflow) { border-top: 1px solid var(--border-subtle); }
.tbracket :deep(.tbracket__player-trigger:hover) { border-color: transparent; color: inherit; background: color-mix(in srgb, var(--accent-primary) 8%, transparent); }
.tbracket :deep(.tbracket__player-trigger:focus-visible) { z-index: 3; outline: 2px solid var(--accent-border); outline-offset: -2px; }
.tbracket :deep(.tbracket__player-trigger .tbracket__seed) { position: absolute; }
.tbracket :deep(.tbracket__player-trigger .tbracket__avatar) { grid-column: 1; }
.tbracket :deep(.tbracket__player-trigger .flag) { grid-column: 2; width: 17px; height: 11px; }
.tbracket :deep(.tbracket__player-trigger strong) { grid-column: 3; min-width: 0; overflow: hidden; color: var(--text-secondary); font-size: 10px; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
.tbracket :deep(.tbracket__player-trigger b) { grid-column: 4; min-width: 16px; color: var(--text-primary); font-size: 10px; font-variant-numeric: tabular-nums; text-align: right; }
.tbracket :deep(.tbracket__action-dots) { grid-column: 5; width: 12px; height: 12px; justify-self: end; color: var(--text-muted); opacity: .68; transition: color .15s ease, opacity .15s ease; }
.tbracket :deep(.tbracket__player-trigger:hover .tbracket__action-dots), .tbracket :deep(.tbracket__player-trigger:focus-visible .tbracket__action-dots) { color: var(--accent-text); opacity: 1; }
.tbracket :deep(.tbracket__player-trigger .tbracket__winner-tag) { min-width: 0; border: 1px solid color-mix(in srgb, var(--accent-border) 58%, var(--border-subtle)); border-radius: 999px; padding: 2px 5px; color: var(--accent-text); background: color-mix(in srgb, var(--accent-primary) 12%, var(--surface-1)); font-size: 7px; font-weight: 850; letter-spacing: .04em; text-align: center; text-transform: uppercase; }
.tbracket :deep(.tbracket__player-trigger.is-winner strong), .tbracket :deep(.tbracket__player-trigger.is-winner b) { color: var(--accent-text); }
.tbracket__player.is-winner strong, .tbracket__player.is-winner b { color: var(--accent-text); }
.tbracket__seed { position: absolute; inset-inline-start: -35px; top: 50%; width: 26px; min-height: 20px; display: grid; place-items: center; transform: translateY(-50%); border: 1px solid var(--border-subtle); border-radius: 4px; color: var(--text-primary); background: var(--surface-2); font-size: 10px; font-variant-numeric: tabular-nums; }
.tbracket__avatar { grid-column: 1; width: 22px; height: 22px; display: grid; place-items: center; overflow: hidden; border: 1px solid color-mix(in srgb, var(--accent-border) 30%, var(--border-subtle)); border-radius: 50%; color: var(--accent-text); background: color-mix(in srgb, var(--accent-primary) 10%, var(--surface-2)); font-size: 7px; font-weight: 800; }
.tbracket__avatar--image { object-fit: cover; }
.tbracket__player .flag { grid-column: 2; width: 17px; height: 11px; }
.tbracket__player strong { grid-column: 3; min-width: 0; overflow: hidden; color: var(--text-secondary); font-size: 10px; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
.tbracket__player b { grid-column: 4; min-width: 16px; color: var(--text-primary); font-size: 10px; font-variant-numeric: tabular-nums; text-align: right; }
.tbracket__player b.tbracket__winner-tag { min-width: 0; border: 1px solid color-mix(in srgb, var(--accent-border) 58%, transparent); border-radius: 999px; padding: 2px 5px; color: var(--accent-text); background: color-mix(in srgb, var(--accent-primary) 12%, var(--surface-1)); font-size: 7px; font-weight: 850; letter-spacing: .04em; text-align: center; text-transform: uppercase; }
.tbracket__result-label { position: absolute; inset-inline-end: 7px; bottom: 2px; color: var(--text-muted); font-size: 7px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
.tbracket__empty-slot { grid-column: 1 / -1; justify-self: end; padding-inline-end: 2px; color: var(--text-muted); font-size: 12px; }
.tbracket__bye { grid-column: 1 / -1; justify-self: end; padding: 2px 7px; border: 1px solid var(--border-subtle); border-radius: 999px; color: var(--text-muted); background: var(--surface-1); font-size: 8px; font-weight: 800; letter-spacing: .08em; }
.tbracket__live { position: absolute; top: -19px; inset-inline-start: 10px; z-index: 2; padding: 2px 6px; border: 1px solid var(--accent-border); border-radius: 3px; color: var(--accent-text); background: var(--surface-1); font-size: 8px; font-weight: 800; text-transform: uppercase; }
.tbracket__champion { position: absolute; z-index: 2; width: 108px; display: grid; justify-items: center; gap: 2px; color: var(--accent-text); pointer-events: none; }
.tbracket__champion-mark { width: 108px; height: 78px; fill: color-mix(in srgb, var(--accent-text) 14%, transparent); stroke: currentColor; stroke-width: 1.8; }
.tbracket__champion strong { font-size: 9px; font-weight: 850; letter-spacing: .1em; line-height: 1.2; }

.tbracket--empty { min-height: 180px; padding: 32px; }
.tbracket--empty h2 { margin: 0 0 8px; font-size: 16px; }
.tbracket--empty p { margin: 0; color: var(--text-secondary); }
.tbracket--embedded { width: 100%; max-width: none; margin: 0; overflow: hidden; border: 0; border-radius: 0; background: transparent; }
.tbracket--embedded .tbracket__toolbar { min-height: 42px; padding: 5px 8px; background: var(--surface-1); }
.tbracket--embedded .tbracket__viewport { height: clamp(360px, 58vh, 620px); border-radius: 0 0 7px 7px; }
.tbracket--embedded .tbracket__control { width: 27px; height: 27px; }
.tbracket--embedded .tbracket__control--label { width: auto; min-width: 47px; padding-inline: 6px; }
.tbracket--embedded .tbracket__caption { max-width: 45%; font-size: 9px; }
.tbracket--embedded .tbracket__match { box-shadow: none; }

@media (max-width: 760px) {
  .tbracket { margin: 12px auto 20px; border-radius: 8px; }
  .tbracket__toolbar { min-height: 52px; gap: 7px; padding: 7px 9px; }
  .tbracket__toolbar h2 { font-size: 11px; letter-spacing: .1em; }
  .tbracket__double-outcomes { padding: 9px; }
  .tbracket__double-outcome { min-height: 50px; padding: 7px 8px; }
  .tbracket__double-outcome small { font-size: 9px; }
  .tbracket__double-outcome strong { font-size: 12px; }
  .tbracket__double-outcomes > p { font-size: 10px; }
  .tbracket__controls { gap: 3px; }
  .tbracket__control { width: 29px; height: 29px; }
  .tbracket__control--label { min-width: 44px; padding-inline: 4px; font-size: 9px; }
  .tbracket__viewport { height: clamp(340px, 58vh, 560px); }
  .tbracket--embedded .tbracket__viewport { height: clamp(330px, 52vh, 500px); }
  .tbracket__player { column-gap: 5px; padding-inline: 7px; }
}
@media (max-width: 480px) {
  .tbracket__double-outcomes { grid-template-columns: 1fr; }
  .tbracket__double-outcomes > p { grid-column: 1; }
}
</style>
