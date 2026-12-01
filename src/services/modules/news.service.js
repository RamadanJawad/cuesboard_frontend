import { apiConfig } from '../api/config';
import { ApiError, apiClient } from '../api/client';
import { newsMockApi } from '../../mocks/news.mock';

const DEFAULT_PAGE_SIZE = 6;

function unwrap(response, message) {
  if (response?.success === 0 || response?.status === 0) throw new ApiError(response?.code || 400, response);
  if (response?.data == null) throw new Error(message);
  return response.data;
}

function mapCategory(category) {
  return { id: category.id, key: category.slug, name: category.name, count: category.article_count ?? null };
}

function mapArticle(article) {
  const publishedAt = article.published_at || article.date || '';
  return {
    id: article.id,
    slug: article.slug,
    title: article.title || '',
    excerpt: article.excerpt || '',
    image: article.cover || article.image || '',
    imagePosition: article.image_position || 'center',
    date: publishedAt.slice(0, 10),
    publishedAt,
    categoryKey: article.category?.slug || article.categoryKey || '',
    categoryName: article.category?.name || article.category || '',
    category: article.category || null,
    featured: Boolean(article.is_featured ?? article.featured),
    organizer: article.organizer || null,
  };
}

function mockList(filters) {
  const all = newsMockApi.list();
  return all.then(({ articles, categories }) => {
    const query = String(filters.search || '').trim().toLocaleLowerCase();
    const filtered = articles.filter((article) => {
      const matchesCategory = !filters.category || filters.category === 'all' || article.categoryKey === filters.category;
      const searchable = `${article.title} ${article.excerpt}`.toLocaleLowerCase();
      return matchesCategory && (!query || searchable.includes(query)) && (!filters.featured || article.featured);
    });
    const start = (filters.page - 1) * filters.perPage;
    return {
      articles: filtered.slice(start, start + filters.perPage).map(mapArticle),
      categories: categories.map((category) => ({ ...category, name: category.key === 'all' ? 'All' : category.key, key: category.key })),
      pagination: { total: filtered.length, currentPage: filters.page, perPage: filters.perPage, totalPages: Math.max(1, Math.ceil(filtered.length / filters.perPage)) },
    };
  });
}

function cleanRichHtml(value) {
  if (typeof value !== 'string' || !value) return '';
  if (typeof DOMParser === 'undefined') return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));

  const parsed = new DOMParser().parseFromString(value, 'text/html');
  const allowedTags = new Set(['P', 'BR', 'H1', 'H2', 'H3', 'H4', 'STRONG', 'B', 'EM', 'I', 'U', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A', 'PRE', 'CODE', 'HR']);
  const blockedTags = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH']);
  const escape = (text) => text.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
  const safeHref = (href) => {
    const trimmed = String(href || '').trim();
    if (!trimmed || /^(javascript|data|vbscript):/i.test(trimmed)) return '';
    try {
      const url = new URL(trimmed, window.location.origin);
      return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? trimmed : '';
    } catch { return ''; }
  };
  const serialize = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return escape(node.nodeValue || '');
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const tag = node.tagName;
    if (blockedTags.has(tag)) return '';
    const children = Array.from(node.childNodes, serialize).join('');
    if (!allowedTags.has(tag)) return children;
    if (tag === 'BR' || tag === 'HR') return `<${tag.toLowerCase()}>`;
    if (tag !== 'A') return `<${tag.toLowerCase()}>${children}</${tag.toLowerCase()}>`;
    const href = safeHref(node.getAttribute('href'));
    const title = node.getAttribute('title');
    const attributes = `${href ? ` href="${escape(href)}" rel="noopener noreferrer" target="_blank"` : ''}${title ? ` title="${escape(title)}"` : ''}`;
    return `<a${attributes}>${children}</a>`;
  };
  return Array.from(parsed.body.childNodes, serialize).join('');
}

export const newsService = {
  async list(options = {}) {
    const filters = {
      page: Math.max(1, Number(options.page) || 1),
      perPage: Math.min(50, Math.max(1, Number(options.perPage) || DEFAULT_PAGE_SIZE)),
      category: options.category || 'all',
      featured: Boolean(options.featured),
      search: String(options.search || '').trim(),
    };
    if (apiConfig.useMockNewsApi || apiConfig.useMockApi) return mockList(filters);

    const params = { page: filters.page, per_page: filters.perPage };
    if (filters.category !== 'all') params.category = filters.category;
    if (filters.featured) params.is_featured = true;
    if (filters.search) params.search = filters.search;
    const [categoryResponse, articleResponse] = await Promise.all([
      apiClient.get('/api/article-categories'),
      apiClient.get('/api/articles', params),
    ]);
    const categoryData = unwrap(categoryResponse, 'The article categories response was invalid.');
    const articleData = unwrap(articleResponse, 'The article list response was invalid.');
    const records = Array.isArray(articleData.data) ? articleData.data : [];
    const categories = Array.isArray(categoryData) ? categoryData.map(mapCategory) : [];
    return {
      articles: records.map(mapArticle),
      categories: [{ key: 'all', name: 'All', count: articleData.total ?? null }, ...categories],
      pagination: {
        total: articleData.total ?? records.length,
        currentPage: articleData.current_page ?? filters.page,
        perPage: articleData.per_page ?? filters.perPage,
        totalPages: articleData.total_pages ?? articleData.last_page ?? 1,
      },
    };
  },

  async getBySlug(slug) {
    if (apiConfig.useMockNewsApi || apiConfig.useMockApi) return newsMockApi.getBySlug(slug);
    const response = await apiClient.get(`/api/articles/${encodeURIComponent(slug)}`);
    const article = unwrap(response, 'The article response was invalid.');
    const normalized = mapArticle(article);
    return {
      ...normalized,
      bodyHtml: cleanRichHtml(article.description || ''),
      date: normalized.date,
      publishedAt: article.published_at || '',
      author: article.organizer?.name || '',
      redirect: article.redirect || null,
    };
  },
};
