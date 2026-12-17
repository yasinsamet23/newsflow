import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFallbackProvider } from '../src/services/news/providers/fallbackProvider.js';
import { createNewsProvider } from '../src/services/news/providerFactory.js';

const quiet = (t) => t.mock.method(console, 'warn', () => {});

function fakeProvider(name, { fail = false } = {}) {
  const provider = {
    name,
    calls: 0,
    async fetchByCategory(category) {
      provider.calls += 1;
      if (provider.fail) throw new Error(`${name} down`);
      return [{ url: `https://${name}.com/${category}` }];
    },
    async search(q) {
      provider.calls += 1;
      if (provider.fail) throw new Error(`${name} down`);
      return [{ url: `https://${name}.com/search?q=${q}` }];
    },
  };
  provider.fail = fail;
  return provider;
}

test('uses the primary provider when it works; the backup is not called', async () => {
  const primary = fakeProvider('newsapi');
  const backup = fakeProvider('guardian');
  const provider = createFallbackProvider([primary, backup]);

  const articles = await provider.fetchByCategory('sports', {});
  assert.equal(articles[0].url, 'https://newsapi.com/sports');
  assert.equal(backup.calls, 0);
  assert.equal(provider.name, 'newsapi+guardian');
});

test('switches to the backup when the primary fails (categories and search)', async (t) => {
  quiet(t);
  const provider = createFallbackProvider([fakeProvider('newsapi', { fail: true }), fakeProvider('guardian')]);

  assert.equal((await provider.fetchByCategory('sports', {}))[0].url, 'https://guardian.com/sports');
  assert.equal((await provider.search('ai', {}))[0].url, 'https://guardian.com/search?q=ai');
});

test('a failed primary is skipped during the cooldown, then retried', async (t) => {
  quiet(t);
  let clock = 0;
  const primary = fakeProvider('newsapi', { fail: true });
  const backup = fakeProvider('guardian');
  const provider = createFallbackProvider([primary, backup], { cooldownMs: 1000, now: () => clock });

  await provider.fetchByCategory('sports', {});
  await provider.fetchByCategory('business', {});
  assert.equal(primary.calls, 1, 'primary is not retried during the cooldown');

  clock = 1001;
  primary.fail = false;
  const articles = await provider.fetchByCategory('health', {});
  assert.equal(articles[0].url, 'https://newsapi.com/health');
  assert.equal(primary.calls, 2);
});

test('when every provider fails, the error is passed on', async (t) => {
  quiet(t);
  const provider = createFallbackProvider([fakeProvider('newsapi', { fail: true }), fakeProvider('guardian', { fail: true })]);
  await assert.rejects(provider.fetchByCategory('sports', {}), /guardian down/);
});

test('factory: the backup is only added when its key is set', (t) => {
  quiet(t);
  const base = { provider: 'newsapi', country: 'us', language: 'en' };
  assert.equal(createNewsProvider({ ...base, newsApiKey: 'a', guardianApiKey: 'b' }).name, 'newsapi+guardian');
  assert.equal(createNewsProvider({ ...base, newsApiKey: 'a', guardianApiKey: '' }).name, 'newsapi');
  assert.equal(createNewsProvider({ ...base, newsApiKey: '', guardianApiKey: 'b' }).name, 'guardian');
  assert.equal(createNewsProvider({ ...base, newsApiKey: '', guardianApiKey: '' }).name, 'mock');
});
