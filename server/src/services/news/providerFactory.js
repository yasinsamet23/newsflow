import { createNewsApiProvider } from './providers/newsApiProvider.js';
import { createGuardianProvider } from './providers/guardianProvider.js';
import { createMockProvider } from './providers/mockProvider.js';
import { createFallbackProvider } from './providers/fallbackProvider.js';

const REAL_PROVIDERS = ['newsapi', 'guardian'];

/**
 * Picks the news providers based on configuration (Strategy pattern).
 * Every provider implements the same interface: fetchByCategory(), search().
 *
 * NEWS_PROVIDER is the primary source. Any other provider that has an API key
 * becomes a backup: if the primary fails (error, rate limit, timeout), the same
 * request is sent to the backup.
 */
export function createNewsProvider(newsConfig) {
  const fallback = (reason) => {
    console.warn(`[news] ${reason} Falling back to the sample (demo) data provider.`);
    return createMockProvider();
  };

  const primary = newsConfig.provider;
  if (primary === 'mock') return createMockProvider();
  if (!REAL_PROVIDERS.includes(primary)) return fallback(`Unknown NEWS_PROVIDER: "${primary}".`);

  const builders = {
    newsapi: () =>
      newsConfig.newsApiKey &&
      createNewsApiProvider({
        apiKey: newsConfig.newsApiKey,
        country: newsConfig.country,
        language: newsConfig.language,
      }),
    guardian: () => newsConfig.guardianApiKey && createGuardianProvider({ apiKey: newsConfig.guardianApiKey }),
  };

  // Primary first, then the others in a fixed order; providers without a key are skipped.
  const order = [primary, ...REAL_PROVIDERS.filter((name) => name !== primary)];
  const providers = order.map((name) => builders[name]()).filter(Boolean);

  if (providers.length === 0) return fallback('No news API key is set (NEWSAPI_KEY / GUARDIAN_API_KEY).');
  if (providers[0].name !== primary) {
    console.warn(`[news] The key for "${primary}" is not set; using ${providers[0].name} instead.`);
  }
  return createFallbackProvider(providers);
}
