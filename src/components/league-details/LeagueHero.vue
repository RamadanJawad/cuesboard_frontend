<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import CroppedImage from '../common/CroppedImage.vue';
import CompetitionShareLink from '../common/CompetitionShareLink.vue';
import CompetitionProcessStatus from '../common/CompetitionProcessStatus.vue';

const props = defineProps({ league: { type: Object, required: true } });
const emit = defineEmits(['copied']);
const { locale, t } = useI18n();
const dateLabel = computed(() => {
    const { startDate, endDate, season } = props.league;
    if (startDate && endDate) return `${formatDate(startDate)} – ${formatDate(endDate)}`;
    return season || startDate || t('common.status.dateTbc');
});
const organizerLogo = computed(() => props.league.organizer.logo
    || (props.league.organizer.name === 'UK Pool Association' ? '/images/uk-pool-association-mark.svg' : ''));
const organizerInitials = computed(() => String(props.league.organizer.name || '')
    .split(/[\s&-]+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((part) => part[0])
    .join('')
    .toUpperCase());
const countryFlag = computed(() => {
    const code = props.league.countryCode || props.league.organizer.flag;
    return code && !['global', 'eu'].includes(code) ? code : '';
});

function formatDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const date = new Date(`${value}T12:00:00`);
    return new Intl.DateTimeFormat(locale.value, { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

function formatMoney(value) {
    return new Intl.NumberFormat(locale.value, {
        style: 'currency',
        currency: props.league.currency || 'GBP',
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);
}
</script>

<template>
    <section class="ld-hero">
        <div class="app-container">
            <router-link class="ld-back" to="/leagues">← {{ $t('leagueDetails.back') }}</router-link>
            <div class="ld-hero__grid">
                <figure><CroppedImage :src="league.coverImage" :crop="league.coverCrop" :position="league.imagePosition" :alt="league.name" /></figure>
                <div class="ld-hero__details">
                    <div class="ld-hero__copy"><b v-if="league.official"><svg class="ld-icon"><use href="#i-trophy" /></svg>{{ $t('leagueDetails.official') }}</b>
                        <CompetitionProcessStatus v-if="league.processStatus" class="ld-hero__status" :status="league.processStatus" />
                        <h1>{{ league.name }}</h1>
                        <p>{{ league.tagline }}</p>
                        <dl>
                            <div class="ld-hero__meta" :aria-label="$t('leagueDetails.duration')"><svg class="ld-icon"><use href="#i-calendar" /></svg><span>{{ dateLabel }}</span></div>
                            <div class="ld-hero__meta" :aria-label="$t('createLeagueUi.location')"><svg class="ld-icon"><use href="#i-pin" /></svg><span class="ld-hero__location">{{ league.location || league.country }}<i v-if="countryFlag" class="flag" :class="`flag--${countryFlag}`" aria-hidden="true"></i></span></div>
                            <div v-if="league.playerCount != null" class="ld-hero__meta" :aria-label="$t('common.labels.players')"><svg class="ld-icon"><use href="#h-users" /></svg><span>{{ $t('leagueDetailsOverview.heroPlayersCount', { count: $n(league.playerCount) }) }}</span></div>
                            <div v-else-if="league.maxPlayers != null" class="ld-hero__meta" :aria-label="$t('leagueDetailsOverview.maxPlayers')"><svg class="ld-icon"><use href="#h-users" /></svg><span>{{ $t('leagueDetailsOverview.maxPlayers') }}: {{ $n(league.maxPlayers) }}</span></div>
                            <div v-if="league.teamCount" class="ld-hero__meta" :aria-label="$t('common.labels.teams')"><svg class="ld-icon"><use href="#h-users" /></svg><span>{{ $t('leagueDetailsOverview.heroTeamsCount', { count: $n(league.teamCount) }) }}</span></div>
                            <div class="ld-hero__organizer" role="group" :aria-label="`${$t('leagueDetails.organizedBy')} ${league.organizer.name}`"><img v-if="organizerLogo" class="ld-hero__organizer-logo" :src="organizerLogo" alt=""><span v-else class="ld-hero__organizer-mark" aria-hidden="true">{{ organizerInitials }}</span><span><small>{{ $t('leagueDetails.organizedBy') }}</small><b>{{ league.organizer.name }}</b><small v-if="league.association">{{ league.association }}</small></span></div>
                        </dl>
                        <div v-if="league.gameType || league.format || league.rounds || league.entryFee != null || league.prizePool != null" class="ld-hero__chips" :aria-label="$t('common.labels.format')">
                            <span v-if="league.gameType">{{ league.gameType }}</span>
                            <span v-if="league.format">{{ league.format }}</span>
                            <span v-if="league.rounds">{{ $t(league.rounds === 1 ? 'createLeague.round' : 'createLeague.rounds', { count: league.rounds }) }}</span>
                            <span v-if="league.entryFee != null">{{ $t('createLeague.fields.entryFee') }} <b dir="ltr">{{ formatMoney(league.entryFee) }}</b></span>
                            <span v-if="league.prizePool != null">{{ $t('createLeague.fields.prizePool') }} <b dir="ltr">{{ formatMoney(league.prizePool) }}</b></span>
                        </div>
                        <div class="ld-hero__share">
                            <CompetitionShareLink competition-type="league" :id="league.id" :title="league.name" icon-only @copied="emit('copied')" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </section>
</template>
