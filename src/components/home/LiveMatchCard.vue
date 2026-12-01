<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  match: {
    type: Object,
    required: true,
  },
});

const { t } = useI18n();
const raceFormat = computed(() => {
  if (props.match.winCondition?.raceTo != null) {
    return t('live.details.raceTo', { count: props.match.winCondition.raceTo });
  }
  if (props.match.winCondition?.bestOf != null) {
    return t('live.details.bestOf', { count: props.match.winCondition.bestOf });
  }
  return '';
});

function humanize(value) {
  return String(value || '').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const roundLabel = computed(() => {
  const roundKey = `tournamentDesign.rounds.${props.match.roundType}`;
  const translatedRound = props.match.roundType ? t(roundKey) : '';
  const roundType = translatedRound && translatedRound !== roundKey
    ? translatedRound
    : humanize(props.match.roundType);
  return [
    props.match.roundNumber != null ? `${t('live.details.round')} ${props.match.roundNumber}` : '',
    roundType,
  ].filter(Boolean).join(' · ');
});

const tableLabel = computed(() => props.match.tableNumber == null || props.match.tableNumber === ''
  ? ''
  : `${t('common.labels.table')} ${props.match.tableNumber}`);
const discipline = computed(() => props.match.discipline || props.match.gameType || '');
</script>

<template>
  <article :class="['ch-lmc', { 'ch-lmc--without-visual': !match.image }]">
    <div class="ch-lmc__body">
      <span v-if="!match.image" class="ch-lmc__live-badge ch-lmc__live-badge--inline">
        {{ $t('common.status.live') }}
      </span>
      <div class="ch-lmc__meta-top">
        <bdi dir="auto" class="ch-lmc__tournament">{{ match.competitionName }}</bdi>
        <span v-if="raceFormat" class="ch-lmc__race">{{ raceFormat }}</span>
      </div>

      <div class="ch-lmc__players">
        <template v-for="(player, index) in match.players" :key="player?.id ?? player?.name ?? index">
          <div v-if="player" class="ch-lmc__player">
          <span
            v-if="player.country"
            :class="`flag flag--${player.country}`"
            :aria-label="player.country.toUpperCase()"
          ></span>
          <bdi dir="auto" class="ch-lmc__player-name">{{ player.name }}</bdi>
          <strong v-if="player.score != null" class="ch-lmc__player-score">{{ player.score }}</strong>
          </div>
        </template>
      </div>

      <div class="ch-lmc__meta-bottom">
        <div v-if="roundLabel || tableLabel" class="ch-lmc__stage">
          <span v-if="roundLabel">{{ roundLabel }}</span>
          <span v-if="roundLabel && tableLabel" class="ch-lmc__dot" aria-hidden="true">&bull;</span>
          <span v-if="tableLabel">{{ tableLabel }}</span>
        </div>
        <bdi v-if="discipline" dir="auto">{{ discipline }}</bdi>
      </div>
    </div>

    <div v-if="match.image" class="ch-lmc__visual">
      <img :src="match.image" :alt="match.competitionName" class="ch-lmc__img" />
      <span class="ch-lmc__live-badge">{{ $t('common.status.live') }}</span>
    </div>
  </article>
</template>
