import { buildArticle } from '../../../utils/article.js';
import { AppError } from '../../../utils/AppError.js';
import { getJson } from './httpJson.js';

const BASE_URL = 'https://newsapi.org/v2';

/** NewsAPI titles usually look like "Title - Source"; strips the source suffix. */
const cleanTitle = (title, source) =>
  source && title.endsWith(` - ${source}`) ? title.slice(0, -(source.length + 3)) : title;

function normalize(articles = [], category) {
  return articles
    .filter((a) => a.title && a.title !== '[Removed]')
    .map((a) =>
      buildArticle({
        title: cleanTitle(a.title, a.source?.name),
        description: a.description,
        url: a.url,
        imageUrl: a.urlToImage,
        source: a.source?.name,
        author: a.author,
        publishedAt: a.publishedAt,
        category,
      }),
    )
    .filter(Boolean);
}

/** NewsAPI.org integration. The API key stays on the server and is sent in an HTTP header. */
export function createNewsApiProvider({ apiKey, country, language }) {
  async function request(endpoint, params) {
    const url = new URL(`${BASE_URL}/${endpoint}`);
    Object.entries(params).forEach(([k, v]) => v != null && v !== '' && url.searchParams.set(k, v));
    const data = await getJson(url, { headers: { 'X-Api-Key': apiKey }, providerName: 'NewsAPI' });
    if (data?.status !== 'ok') throw new AppError(502, 'Could not fetch data from the news source.');
    return data;
  }

  return {
    name: 'newsapi',
    async fetchByCategory(category, { page, pageSize, q }) {
      const data = await request('top-headlines', { country, category, page, pageSize, q });
      return normalize(data.articles, category);
    },
    async search(q, { page, pageSize }) {
      const data = await request('everything', { q, language, sortBy: 'publishedAt', page, pageSize });
      return normalize(data.articles, null);
    },
  };
}
