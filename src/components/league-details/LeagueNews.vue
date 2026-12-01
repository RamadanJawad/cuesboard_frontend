<script setup>
defineProps({ league: { type: Object, required: true } });
defineEmits(['notice']);
</script>

<template>
    <section class="ld-news">
        <article class="ld-featured">
            <figure><img :src="league.news.featured.image" alt=""><b>{{ $t('leagueDetails.featured') }}</b></figure>
            <div>
                <header><span>{{ $t('leagueDetails.announcement') }}</span><small>{{ $t('leagueDetails.daysAgo',{count:2}) }}</small></header>
                <h2>{{ league.news.featured.title }}</h2>
                <p>{{ league.news.featured.description }}</p>
                <footer><span><i :class="`flag flag--${league.organizer.flag}`"></i><b>{{ league.organizer.name }}</b><small>{{ $t('leagueDetails.officialSource') }}</small></span><button type="button" @click="$emit('notice',$t('leagueDetails.articleSoon'))">{{ $t('leagueDetails.fullArticle') }} <svg class="ld-icon"><use href="#i-arrow" /></svg></button></footer>
            </div>
        </article>
        <header class="ld-news__heading">
            <h2><svg class="ld-icon"><use href="#h-news" /></svg>{{ $t('leagueDetails.latestNews') }}</h2><button type="button" @click="$emit('notice',$t('leagueDetails.archiveSoon'))">{{ $t('leagueDetails.viewAllNews') }} <svg class="ld-icon"><use href="#i-arrow" /></svg></button></header>
        <div
            class="ld-news-grid">
            <article v-for="article in league.news.articles" :key="article[0]"><img :src="article[4]" alt="">
                <header><span :class="article[1].toLowerCase()">{{ article[1] }}</span><small>{{ article[2] }}</small></header>
                <h3>{{ article[0] }}</h3>
                <p>{{ article[3] }}</p>
                <footer><i class="ld-news-avatar"></i><span><b>{{ article[5] }}</b><small>{{ article[5] === 'UK Pool Association' ? $t('leagueDetails.officialSource') : $t('leagueDetails.cueArenaNews') }}</small></span></footer>
            </article>
            </div>
    </section>
</template>
