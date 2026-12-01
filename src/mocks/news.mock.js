export const newsCategories = [
  { key: 'all', count: 48 },
  { key: 'announcements', count: 8 },
  { key: 'tournamentNews', count: 12 },
  { key: 'playerStories', count: 9 },
  { key: 'interviews', count: 6 },
  { key: 'tipsTraining', count: 10 },
  { key: 'community', count: 3 },
];

export const newsArticles = [
  {
    id: 'news_100', slug: 'cuearena-open-2025',
    title: 'CueBoard Open 2025 Set to Welcome Top Players from Around the World',
    excerpt: 'The CueBoard Open 2025 is officially confirmed, bringing together leading cue sports players for an international competition.',
    image: '/images/european-8ball-cover.png', imagePosition: '50% 54%', date: '2026-09-28', publishedAt: '2026-09-28',
    category: 'Tournament News', categoryKey: 'tournamentNews', featured: true,
    author: { name: 'CueBoard Team', avatar: '' }, readTime: 5, popularity: 1020,
    content: [
      { type: 'paragraph', text: 'The CueBoard Open 2025 is officially confirmed and will take place later this year, bringing together some of the best cue sports players from around the world. The tournament promises high-level competition, exciting matches, and a great opportunity for players and fans to be part of a truly international event.' },
      { type: 'paragraph', text: 'With a larger venue, an improved format, and international participation, this year’s edition aims to set a new standard for cue sports tournaments. More details, including registration information and official schedules, will be announced soon.' },
      { type: 'paragraph', text: 'Stay tuned to CueBoard for the latest updates.' },
    ],
  },
  {
    id: 'news_101', slug: 'world-blackball-championship-doha-2026',
    title: 'World Blackball Championship 2026 Set to Take Place in Doha',
    excerpt: 'The biggest blackball event of the year brings together top players from around the world...',
    translations: { ar: { title: 'بطولة العالم للبلاك بول 2026 تُقام في الدوحة', excerpt: 'يجمع أكبر حدث للبلاك بول هذا العام نخبة اللاعبين من أنحاء العالم...' } },
    image: '/images/background.png', imagePosition: '76% 46%', date: '2026-09-18',
    category: 'Tournament News', categoryKey: 'tournamentNews', featured: true,
    publishedAt: '2026-09-18', author: { name: 'CueBoard Team', avatar: '' }, readTime: 6, popularity: 980,
    content: [{ type: 'paragraph', text: 'The world’s leading blackball players will gather in Doha for the 2026 World Blackball Championship. The event is expected to bring a week of high-level competition and memorable moments for players and fans.' }, { type: 'paragraph', text: 'Further details about the schedule, venue, and registration will be shared by the organizers in the coming weeks.' }],
  },
  {
    id: 'news_102', slug: 'daniel-harris-world-stage',
    title: 'Daniel Harris: From Local Leagues to the World Stage',
    excerpt: 'We sit down with Daniel Harris to talk about his journey, training routine, and goals for 2026...',
    translations: { ar: { title: 'Daniel Harris: من الدوريات المحلية إلى الساحة العالمية', excerpt: 'نتحدث مع Daniel Harris عن مسيرته وبرنامجه التدريبي وأهدافه لعام 2026...' } },
    image: '/images/european-8ball-cover.png', imagePosition: '75% 42%', date: '2026-09-16',
    category: 'Player Stories', categoryKey: 'playerStories', featured: false,
    publishedAt: '2026-09-16', author: { name: 'CueBoard Team', avatar: '' }, readTime: 5, popularity: 840,
    content: [{ type: 'paragraph', text: 'Daniel Harris began competing in local leagues and steadily built a reputation for his focus and determination. Today, he is taking that experience to the international stage.' }, { type: 'paragraph', text: 'In this profile, Daniel talks about the people who helped him along the way, the routines that keep him improving, and the goals he has set for the next chapter of his career.' }],
  },
  {
    id: 'news_103', slug: 'proven-techniques-improve-your-break',
    title: '5 Proven Techniques to Improve Your Break',
    excerpt: 'A detailed guide from top coaches on how to build a more consistent and powerful break...',
    translations: { ar: { title: '5 أساليب مجرّبة لتحسين ضربة البداية', excerpt: 'دليل مفصّل من مدربين بارزين لتطوير ضربة بداية أكثر ثباتًا وقوة...' } },
    image: '/images/background.png', imagePosition: '78% 52%', date: '2026-09-12',
    category: 'Tips & Training', categoryKey: 'tipsTraining', featured: false,
    publishedAt: '2026-09-12', author: { name: 'CueBoard Academy', avatar: '' }, readTime: 7, popularity: 760,
    content: [{ type: 'paragraph', text: 'A reliable break starts with a repeatable stance, a clear aiming point, and a smooth acceleration through the cue ball. Small adjustments to your bridge and cue alignment can make a noticeable difference.' }, { type: 'paragraph', text: 'Practice one change at a time and track how the cue ball and rack respond. Consistency matters more than raw power, and a controlled break gives you the best chance to continue the run.' }],
  },
  {
    id: 'news_104', slug: 'cuearena-expands-middle-east',
    title: 'CueBoard Expands to the Middle East',
    excerpt: "We're excited to announce our expansion into the Middle East, with new tournaments and leagues coming soon...",
    translations: { ar: { title: 'CueBoard تتوسع في الشرق الأوسط', excerpt: 'يسرّنا الإعلان عن توسعنا في الشرق الأوسط، مع بطولات ودوريات جديدة قريبًا...' } },
    image: '/images/background.png', imagePosition: '20% 37%', date: '2026-09-10',
    category: 'Announcements', categoryKey: 'announcements', featured: false,
    publishedAt: '2026-09-10', author: { name: 'CueBoard Team', avatar: '' }, readTime: 4, popularity: 690,
    content: [{ type: 'paragraph', text: 'CueBoard is expanding its community across the Middle East, with new tournaments, leagues, and opportunities for local players to compete and connect.' }, { type: 'paragraph', text: 'We look forward to working with clubs and organizers in the region. More information about upcoming events will be announced soon.' }],
  },
  {
    id: 'news_105', slug: 'skyline-pool-lounge-partner-club',
    title: 'New Partner Club: Skyline Pool Lounge',
    excerpt: 'Welcome to our newest partner club in Dubai. A world-class venue with 20+ tables, now hosting CueBoard events...',
    translations: { ar: { title: 'نادٍ شريك جديد: Skyline Pool Lounge', excerpt: 'نرحّب بأحدث أنديتنا الشريكة في دبي، وهي وجهة عالمية تضم أكثر من 20 طاولة وتستضيف الآن فعاليات CueBoard...' } },
    image: '/images/european-8ball-cover.png', imagePosition: '50% 70%', date: '2026-09-08',
    category: 'Community', categoryKey: 'community', featured: false,
    publishedAt: '2026-09-08', author: { name: 'CueBoard Team', avatar: '' }, readTime: 3, popularity: 530,
    content: [{ type: 'paragraph', text: 'Skyline Pool Lounge has joined the CueBoard partner club network. The Dubai venue features more than 20 tables and will host CueBoard events for players in the area.' }, { type: 'paragraph', text: 'We are excited to welcome Skyline Pool Lounge and its community to CueBoard.' }],
  },
  {
    id: 'news_106', slug: 'exclusive-interview-james-carter',
    title: 'Exclusive Interview with James Carter',
    excerpt: 'James shares his thoughts on the current season, rising talent, and the future of professional blackball...',
    translations: { ar: { title: 'مقابلة حصرية مع James Carter', excerpt: 'يتحدث James عن الموسم الحالي والمواهب الصاعدة ومستقبل البلاك بول الاحترافي...' } },
    image: '/images/background.png', imagePosition: '78% 38%', date: '2026-09-05',
    category: 'Interviews', categoryKey: 'interviews', featured: false,
    publishedAt: '2026-09-05', author: { name: 'CueBoard Team', avatar: '' }, readTime: 8, popularity: 910,
    content: [{ type: 'paragraph', text: 'James Carter reflects on the current competitive scene, the emerging players making an impression, and the future of professional blackball.' }, { type: 'paragraph', text: 'In this conversation, he also shares how he prepares for major events and what continues to motivate him at the table.' }],
  },
];

export const newsMockApi = {
  async list() {
    await new Promise((resolve) => setTimeout(resolve, 120));
    return {
      articles: newsArticles.map((article) => ({ ...article })),
      categories: newsCategories.map((category) => ({
        ...category,
        count: category.key === 'all'
          ? newsArticles.length
          : newsArticles.filter((article) => article.categoryKey === category.key).length,
      })),
    };
  },
  async getBySlug(slug) {
    await new Promise((resolve) => setTimeout(resolve, 120));
    const article = newsArticles.find((item) => item.slug === slug);
    return article ? { ...article, content: article.content?.map((block) => ({ ...block })) || [] } : null;
  },
};
