import { config } from './config/env.js';
import { createApp } from './app.js';
import { JsonStore } from './db/JsonStore.js';
import { connectMongo } from './db/mongo.js';
import { createUserRepository } from './repositories/userRepository.js';
import { createMongoUserRepository } from './repositories/mongoUserRepository.js';
import { createBookmarkRepository } from './repositories/bookmarkRepository.js';
import { createMongoBookmarkRepository } from './repositories/mongoBookmarkRepository.js';
import { createHistoryRepository } from './repositories/historyRepository.js';
import { createMongoHistoryRepository } from './repositories/mongoHistoryRepository.js';
import { createNewsProvider } from './services/news/providerFactory.js';
import { createNewsService } from './services/news/newsService.js';

/** MongoDB when MONGODB_URI is set, otherwise the JSON file (no setup needed). */
async function createStorage() {
  if (config.mongodbUri) {
    const { client, db } = await connectMongo(config.mongodbUri, config.mongodbDb);
    return {
      label: `MongoDB (database: ${config.mongodbDb})`,
      userRepository: await createMongoUserRepository(db),
      bookmarkRepository: await createMongoBookmarkRepository(db),
      historyRepository: await createMongoHistoryRepository(db),
      close: () => client.close(),
    };
  }
  const store = new JsonStore(config.dataFile, { users: [], bookmarks: [], history: [] });
  await store.init();
  return {
    label: `JSON file (${config.dataFile})`,
    userRepository: createUserRepository(store),
    bookmarkRepository: createBookmarkRepository(store),
    historyRepository: createHistoryRepository(store),
    close: async () => {},
  };
}

let storage;
try {
  storage = await createStorage();
} catch (err) {
  console.error(`[server] ${err.message}`);
  process.exit(1);
}

const newsService = createNewsService({
  provider: createNewsProvider(config.news),
  cacheTtlSeconds: config.news.cacheTtlSeconds,
});

const app = createApp({
  userRepository: storage.userRepository,
  bookmarkRepository: storage.bookmarkRepository,
  historyRepository: storage.historyRepository,
  newsService,
});

const server = app.listen(config.port, () => {
  console.log(`[server] http://localhost:${config.port} (env: ${config.env}, news provider: ${newsService.providerName})`);
  console.log(`[server] storage: ${storage.label}`);
});

// Hosting platforms send SIGTERM before stopping the app: finish requests, then close the database.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => {
    server.close(() => storage.close().finally(() => process.exit(0)));
  });
}
