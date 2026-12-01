<script setup>
import { computed, ref } from 'vue';
import { validRank } from '../../utils/tournamentPublic.js';
import { formatBilliardsRanking } from '../../utils/playerRankings.js';
import PublicHeading from '../tournaments/PublicHeading.vue';
import PublicIcon from '../tournaments/PublicIcon.vue';
import '../../assets/styles/tournament-public.css';

const props = defineProps({ league: { type: Object, required: true }, resource: { type: Object, default: null } });
const emit = defineEmits(['page', 'retry']);
const query = ref('');
const country = ref('all');
const players = computed(() => props.resource?.items || []);
const countryOptions = computed(() => [...new Set(players.value.map((player) => player.country).filter(Boolean))].sort());
const visiblePlayers = computed(() => players.value.filter((player) =>
  `${player.name} ${player.country} ${player.city}`.toLowerCase().includes(query.value.trim().toLowerCase())
  && (country.value === 'all' || player.country === country.value)));
const page = (value) => emit('page', value);
const initials = (player) => (player?.name || '').split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase();
</script>

<template>
  <section class="ld-panel tp-card tp-public tp-players ld-player-roster">
    <div class="tp-toolbar">
      <PublicHeading icon="org-users" :title="$t('leagueDetails.allPlayers', { count: players.length, total: resource?.pagination?.total ?? 0 })" :subtitle="$t('leagueDetails.playersSubtitle', { name: league.name })" />
      <div class="tp-controls">
        <label class="tp-search"><PublicIcon name="i-search" /><input v-model="query" type="search" :aria-label="$t('leagueDetails.searchPlayers')" :placeholder="$t('leagueDetails.searchPlayers')"></label>
        <select v-model="country" :aria-label="$t('common.labels.country')"><option value="all">{{ $t('common.labels.allCountries') }}</option><option v-for="name in countryOptions" :key="name" :value="name">{{ name }}</option></select>
      </div>
    </div>
    <p v-if="resource?.loading" class="ld-data-state" role="status">{{ $t('leagueData.loadingPlayers') }}</p>
    <div v-else-if="resource?.error" class="ld-data-state" role="alert"><p>{{ resource.error }}</p><button type="button" @click="emit('retry')">{{ $t('common.actions.retry') }}</button></div>
    <p v-else-if="!players.length" class="ld-empty-state">{{ $t('leagueDetailsEmpty.playersUnavailable') }}</p>
    <p v-else-if="!visiblePlayers.length" class="ld-empty-state">{{ $t('leagueDetailsEmpty.playerSearch') }}</p>
    <template v-else>
      <div class="tp-table-scroll">
        <table class="tp-player-table">
          <thead><tr><th scope="col">#</th><th scope="col">{{ $t('common.labels.player') }}</th><th scope="col">{{ $t('common.labels.location') }}</th><th scope="col">{{ $t('common.labels.country') }}</th><th scope="col">{{ $t('playerRankings.internationalRanking') }}</th><th scope="col">{{ $t('playerRankings.cueStandingsRanking') }}</th><th scope="col">{{ $t('playerRankings.billiardsRanking') }}</th><th scope="col"><span class="tp-sr-only">{{ $t('common.labels.action') }}</span></th></tr></thead>
          <tbody>
            <tr v-for="(player, index) in visiblePlayers" :key="player.id">
              <td>{{ index + 1 }}</td>
              <td><div class="tp-player-identity"><img v-if="player.image" class="tp-avatar" :src="player.image" alt="" loading="lazy"><span v-else class="tp-avatar" aria-hidden="true">{{ initials(player) }}</span><span><strong>{{ player.name }}</strong><small>{{ $t('tournamentDesign.participant') }}</small></span></div></td>
              <td>{{ player.city || '—' }}</td>
              <td><span class="tp-country"><span v-if="player.flag" role="img" :aria-label="player.country">{{ player.flag }}</span>{{ player.country || '—' }}</span></td>
              <td class="tp-rank"><span :class="{ 'tp-missing': !validRank(player.internationalRank) }">{{ validRank(player.internationalRank) ?? '—' }}</span></td>
              <td class="tp-rank"><span :class="{ 'tp-missing': !validRank(player.cueRank) }">{{ validRank(player.cueRank) ?? '—' }}</span></td>
              <td class="tp-rank"><span :class="{ 'tp-missing': player.billiardsRanking == null }">{{ formatBilliardsRanking(player.billiardsRanking, { prefix: false }) }}</span></td>
              <td><router-link class="tp-button" :to="{ name: 'player-details', params: { id: player.id } }"><PublicIcon name="org-users" />{{ $t('common.actions.viewProfile') }}<span class="tp-sr-only"> · {{ player.name }}</span></router-link></td>
            </tr>
          </tbody>
        </table>
      </div>
      <nav v-if="resource.pagination.totalPages > 1" class="ld-data-pagination" :aria-label="$t('leagueData.playersPages')"><button type="button" :disabled="resource.pagination.currentPage <= 1" @click="page(resource.pagination.currentPage - 1)">{{ $t('common.actions.previous') }}</button><span>{{ $t('leagueData.page', { page: resource.pagination.currentPage, total: resource.pagination.totalPages }) }}</span><button type="button" :disabled="resource.pagination.currentPage >= resource.pagination.totalPages" @click="page(resource.pagination.currentPage + 1)">{{ $t('common.actions.next') }}</button></nav>
    </template>
  </section>
</template>

<style scoped>
.ld-data-state{padding:24px;color:var(--text-secondary)}.ld-data-state button,.ld-data-pagination button{border:1px solid var(--border-subtle);border-radius:10px;background:var(--surface-1);color:var(--text-primary);padding:8px 12px}.ld-data-pagination{display:flex;justify-content:center;align-items:center;gap:12px;margin-top:20px;color:var(--text-secondary)}.ld-data-pagination button:disabled{opacity:.45;cursor:not-allowed}
</style>
