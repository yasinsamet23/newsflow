import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNewsService } from '../src/services/news/newsService.js';
import { safeUrl } from '../src/utils/article.js';

const article = (url, category, minutesAgo) => ({
  id: url,
  url,
  title: url,
  category,
  publishedAt: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
});

test('identical requests are served from cache; the provider is called once', async () => {
  let calls = 0;
  const provider = {
    name: 'fake',
    fetchByCategory: async () => {
      calls += 1;
      return [article('https://a.com/1', 'sports', 1)];
    },
  };
  const service = createNewsService({ provider });
  await Promise.all([service.getByCategory('sports'), service.getByCategory('sports')]);
  await service.getByCategory('sports');
  assert.equal(calls, 1);
});

test('feed: duplicates are removed and other categories still load when one fails', async () => {
  const provider = {
    name: 'fake',
    fetchByCategory: async (category) => {
      if (category === 'health') throw new Error('quota exceeded');
      return [article('https://a.com/shared', category, 5), article(`https://a.com/${category}`, category, 1)];
    },
  };
  const service = createNewsService({ provider });
  const feed = await service.getFeed(['sports', 'business', 'health']);
  assert.equal(feed.articles.length, 3);
  assert.deepEqual(feed.failedCategories, ['health']);
  assert.equal(feed.articles.at(-1).url, 'https://a.com/shared');
});

test('safeUrl only accepts http(s) links', () => {
  assert.equal(safeUrl('javascript:alert(1)'), null);
  assert.equal(safeUrl('https://example.com/x'), 'https://example.com/x');
});
