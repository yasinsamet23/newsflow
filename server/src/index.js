import { config } from './config/env.js';
import { createApp } from './app.js';
import { JsonStore } from './db/JsonStore.js';
import { createUserRepository } from './repositories/userRepository.js';
import { createNewsProvider } from './services/news/providerFactory.js';
import { createNewsService } from './services/news/newsService.js';

const store = new JsonStore(config.dataFile, { users: [] });
await store.init();

const newsService = createNewsService({
  provider: createNewsProvider(config.news),
  cacheTtlSeconds: config.news.cacheTtlSeconds,
});

const app = createApp({ userRepository: createUserRepository(store), newsService });

app.listen(config.port, () => {
  console.log(`[server] http://localhost:${config.port} (env: ${config.env}, news provider: ${newsService.providerName})`);
});
