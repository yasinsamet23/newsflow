import { buildArticle } from '../../../utils/article.js';

/**
 * A provider that generates deterministic sample data, so the app can be
 * tried without an API key and tests can run offline.
 */
const TOPICS = {
  general: ['Parliament passes new regulation', 'City unveils new public transport plan', 'Weather: rain expected this weekend', 'New park project announced downtown'],
  technology: ['New AI-powered assistant unveiled', 'Major step forward in chip manufacturing', 'Open-source community ships security update', '6G trials completed successfully'],
  business: ['Central bank announces interest rate decision', 'Stocks close the day higher', 'Exports hit a record high', 'New venture fund targets startups'],
  sports: ['Derby ends in a draw', 'National team squad announced', 'Basketball playoff race heats up', 'Marathon course record broken'],
  science: ['New exoplanet discovered', 'Quantum computer error rates drop', 'New findings from Antarctic glaciers', 'Breakthrough in gene editing study'],
  health: ['Experts share winter nutrition tips', 'New vaccine study shows promise', 'How daily walks boost heart health', 'The link between sleep and immunity'],
  entertainment: ['Film festival winners announced', 'The most streamed albums of the year', 'First trailer released for new season', 'Concert tour dates revealed'],
};

const SOURCES = ['Demo News', 'Sample Wire', 'Test Times'];

function generate(category, page, pageSize, now) {
  const topics = TOPICS[category] ?? TOPICS.general;
  return Array.from({ length: pageSize }, (_, i) => {
    const index = (page - 1) * pageSize + i;
    const title = `${topics[index % topics.length]} (#${index + 1})`;
    return buildArticle({
      title,
      description: 'This is a sample article shown when no API key is configured. Add NEWSAPI_KEY to the .env file to see real news.',
      url: `https://example.com/demo/${category}/${index + 1}`,
      imageUrl: null,
      source: SOURCES[index % SOURCES.length],
      author: null,
      publishedAt: new Date(now - index * 47 * 60_000).toISOString(),
      category,
    });
  });
}

export function createMockProvider() {
  const MAX_ITEMS = 60;
  return {
    name: 'mock',
    async fetchByCategory(category, { page, pageSize, q }) {
      if ((page - 1) * pageSize >= MAX_ITEMS) return [];
      const items = generate(category, page, pageSize, Date.now());
      return q ? items.filter((a) => a.title.toLowerCase().includes(q.toLowerCase())) : items;
    },
    async search(q, { page, pageSize }) {
      const needle = q.toLowerCase();
      return Object.keys(TOPICS)
        .flatMap((c) => generate(c, page, pageSize, Date.now()))
        .filter((a) => a.title.toLowerCase().includes(needle))
        .slice(0, pageSize);
    },
  };
}
