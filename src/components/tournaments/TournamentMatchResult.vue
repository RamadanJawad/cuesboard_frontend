<script setup>
import { hasRecordedScore, matchWinner } from '../../utils/tournamentPublic.js';
defineProps({ match: { type: Object, required: true }, compact: Boolean });
</script>
<template>
  <span class="tp-result" :class="{ 'tp-result--compact': compact }">
    <strong v-if="hasRecordedScore(match)" class="tp-score" dir="ltr">{{ match.score1 }} <span>–</span> {{ match.score2 }}</strong>
    <template v-else-if="match.resultType === 'winner_only'"><strong>{{ $t('tournamentPublic.winnerRecordedLabel') }}</strong><small>{{ compact && matchWinner(match) ? matchWinner(match).name : $t('tournamentDesign.scoreUnavailable') }}</small></template>
    <span v-else>{{ $t('common.labels.versus') }}</span>
  </span>
</template>
