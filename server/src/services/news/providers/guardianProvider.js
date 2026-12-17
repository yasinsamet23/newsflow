import { buildArticle } from '../../../utils/article.js';
import { getJson } from './httpJson.js';

const BASE_URL = 'https://content.guardianapis.com/search';

/** Maps app categories to The Guardian sections. */
const SECTIONS = {
  general: 'world',
  technology: 'technology',
  business: 'business',
  sports: 'sport',
  science: 'science',
  health: 'society',
  entertainment: 'culture',
};

function normalize(results = [], category) {
  return results
    .map((r) =>
      buildArticle({
        title: r.webTitle,
        description: r.fields?.trailText,
        url: r.webUrl,
        imageUrl: r.fields?.thumbnail,
        source: 'The Guardian',
        author: r.fields?.byline,
        publishedAt: r.webPublicationDate,
        category,
      }),
    )
    .filter(Boolean);
}

/** The Guardian Open Platform integration (alternative provider). */
export function createGuardianProvider({ apiKey }) {
  async function request(params) {
    const url = new URL(BASE_URL);
    const all = { ...params, 'show-fields': 'thumbnail,trailText,byline', 'order-by': 'newest', 'api-key': apiKey };
    Object.entries(all).forEach(([k, v]) => v != null && v !== '' && url.searchParams.set(k, v));
    const data = await getJson(url, { providerName: 'Guardian' });
    return data?.response?.results ?? [];
  }

  return {
    name: 'guardian',
    async fetchByCategory(category, { page, pageSize, q }) {
      const results = await request({ section: SECTIONS[category], page, 'page-size': pageSize, q });
      return normalize(results, category);
    },
    async search(q, { page, pageSize }) {
      return normalize(await request({ q, page, 'page-size': pageSize }), null);
    },
  };
}
