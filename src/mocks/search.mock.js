const images = {
  arena: '/images/background.png',
  europe: '/images/european-8ball-cover.png',
  mena: '/images/background.png',
};

const searchFixture = {
  counts: { all: 36, tournaments: 8, players: 12, news: 16 },
  tournaments: [
    { id: 'search_tournament_001', name: 'Swiss Silver', status: 'Live', dates: 'Sep 15, 2026 - Sep 20, 2026', location: 'Zurich, Switzerland', country: 'ch', players: 8, gameType: 'Blackball', image: images.arena, imagePosition: 'center 68%' },
    { id: 'search_tournament_002', name: 'Swiss Gold', status: null, dates: 'Sep 15, 2026 - Sep 20, 2026', location: 'Zurich, Switzerland', country: 'ch', players: 8, gameType: 'Blackball', image: images.europe, imagePosition: 'center 72%' },
    { id: 'tournament_011', name: 'Swiss Open', status: null, dates: 'Oct 3, 2026 - Oct 8, 2026', location: 'Geneva, Switzerland', country: 'ch', players: 32, gameType: '9-Ball', image: images.mena, imagePosition: 'center 62%' },
  ],
  players: [
    { id: 'player_101', name: 'Alexander Regli', country: 'Switzerland', countryCode: 'ch', ranking: '#18 World Ranking', image: images.europe, imagePosition: '75% 42%' },
    { id: 'player_102', name: 'Nina Müller', country: 'Switzerland', countryCode: 'ch', ranking: '#42 World Ranking', image: images.mena, imagePosition: '67% 42%' },
    { id: 'player_103', name: 'Marco Keller', country: 'Switzerland', countryCode: 'ch', ranking: '#57 World Ranking', image: images.arena, imagePosition: '75% 42%' },
    { id: 'player_104', name: 'Sophie Weber', country: 'Switzerland', countryCode: 'ch', ranking: '#68 World Ranking', image: images.mena, imagePosition: '30% 45%' },
  ],
  news: [
    { id: 'news_101', title: 'Swiss Open 2026: Teams Announced', excerpt: 'Top players from across Europe set for another thrilling edition in Geneva.', date: 'Sep 10, 2026', readTime: '8 min read', image: images.arena, imagePosition: 'center 70%' },
    { id: 'news_102', title: 'Five Swiss Players to Watch in 2026', excerpt: 'A closer look at Switzerland’s rising talents in the global pool scene.', date: 'Sep 8, 2026', readTime: '5 min read', image: images.mena, imagePosition: 'center 44%' },
    { id: 'news_103', title: 'Zurich Becomes a Global Hub for Pool', excerpt: 'How Switzerland is growing its billiards community and attracting top events.', date: 'Aug 28, 2026', readTime: '6 min read', image: images.europe, imagePosition: 'center 65%' },
  ],
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export const searchMockApi = {
  async search(query = '') {
    return { query: query.trim(), ...clone(searchFixture) };
  },
};
