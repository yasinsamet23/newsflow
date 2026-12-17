import { TtlCache } from '../../utils/TtlCache.js';

export const PAGE_SIZE = 20;
export const MAX_PAGE = 5;

const byNewest = (a, b) => new Date(b.publishedAt ?? 0) - new Date(a.publishedAt ?? 0);

/**
 * News business logic: caching, merging the personal feed, de-duplication.
 * Provider-agnostic; works the same no matter which API is used.
 */
export function createNewsService({ provider, cacheTtlSeconds = 600 }) {
  const cache = new TtlCache({ ttlMs: cacheTtlSeconds * 1000 });

  /** Also collapses concurrent requests for the same key into a single API call. */
  function cached(key, loader) {
    const hit = cache.get(key);
    if (hit) return hit;
    const promise = loader().catch((err) => {
      cache.delete(key);
      throw err;
    });
    cache.set(key, promise);
    return promise;
  }

  const loadCategory = (category, page, q = '') =>
    cached(`cat:${category}:${page}:${q}`, () => provider.fetchByCategory(category, { page, pageSize: PAGE_SIZE, q }));

  const hasMore = (articles, page) => articles.length >= PAGE_SIZE && page < MAX_PAGE;

  return {
    providerName: provider.name,

    async getByCategory(category, { page = 1, q } = {}) {
      const articles = await loadCategory(category, page, q);
      return { articles, page, hasMore: hasMore(articles, page) };
    },

    async search(q, { page = 1 } = {}) {
      const articles = await cached(`search:${q.toLowerCase()}:${page}`, () =>
        provider.search(q, { page, pageSize: PAGE_SIZE }),
      );
      return { articles, page, hasMore: hasMore(articles, page) };
    },

    /** Merges articles from all of the user's chosen categories into a single feed. */
    async getFeed(categories, { page = 1 } = {}) {
      const results = await Promise.allSettled(categories.map((c) => loadCategory(c, page)));
      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      if (fulfilled.length === 0 && results.length > 0) throw results[0].reason;

      const seen = new Set();
      const articles = fulfilled
        .flatMap((r) => r.value)
        .filter((a) => !seen.has(a.url) && seen.add(a.url))
        .sort(byNewest);

      return {
        articles,
        page,
        hasMore: fulfilled.some((r) => hasMore(r.value, page)),
        failedCategories: categories.filter((_, i) => results[i].status === 'rejected'),
      };
    },
  };
}
