import { createNewsApiProvider } from './providers/newsApiProvider.js';
import { createGuardianProvider } from './providers/guardianProvider.js';
import { createMockProvider } from './providers/mockProvider.js';

/**
 * Picks the news provider based on configuration (Strategy pattern).
 * Every provider implements the same interface: fetchByCategory(), search().
 */
export function createNewsProvider(newsConfig) {
  const fallback = (reason) => {
    console.warn(`[news] ${reason} Falling back to the sample (demo) data provider.`);
    return createMockProvider();
  };

  switch (newsConfig.provider) {
    case 'mock':
      return createMockProvider();
    case 'guardian':
      if (!newsConfig.guardianApiKey) return fallback('GUARDIAN_API_KEY is not set.');
      return createGuardianProvider({ apiKey: newsConfig.guardianApiKey });
    case 'newsapi':
      if (!newsConfig.newsApiKey) return fallback('NEWSAPI_KEY is not set.');
      return createNewsApiProvider({
        apiKey: newsConfig.newsApiKey,
        country: newsConfig.country,
        language: newsConfig.language,
      });
    default:
      return fallback(`Unknown NEWS_PROVIDER: "${newsConfig.provider}".`);
  }
}
