import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { JsonStore } from '../src/db/JsonStore.js';
import { connectMongo } from '../src/db/mongo.js';
import { buildArticle } from '../src/utils/article.js';
import { createHistoryRepository, MAX_HISTORY } from '../src/repositories/historyRepository.js';
import { createMongoHistoryRepository } from '../src/repositories/mongoHistoryRepository.js';

const articleFor = (n) =>
  buildArticle({ title: `Story ${n}`, url: `https://example.com/story/${n}`, category: 'business' });

/**
 * Both storage implementations must behave the same. The MongoDB suite runs only
 * when TEST_MONGODB_URI is set, and uses its own throwaway database.
 */
function repositoryContract(name, setup) {
  describe(`history repository: ${name}`, () => {
    let repo;
    let teardown;
    before(async () => {
      ({ repo, teardown } = await setup());
    });
    after(() => teardown?.());

    test('add records the article with readAt and without the owner field', async () => {
      const entry = await repo.add('user-1', articleFor(1));
      assert.equal(entry.id, articleFor(1).id);
      assert.ok(entry.readAt);
      assert.equal(entry.userId, undefined);
      assert.equal(entry._id, undefined);
    });

    test('reading an article again moves it to the top without a duplicate', async () => {
      await sleep(5);
      await repo.add('user-1', articleFor(2));
      await sleep(5);
      await repo.add('user-1', articleFor(1));
      assert.deepEqual(
        (await repo.list('user-1')).map((e) => e.title),
        ['Story 1', 'Story 2'],
      );
    });

    test('history is private to each user', async () => {
      await repo.add('user-2', articleFor(3));
      assert.deepEqual(
        (await repo.list('user-2')).map((e) => e.title),
        ['Story 3'],
      );
      assert.equal((await repo.list('user-1')).length, 2);
    });

    test(`only the latest ${MAX_HISTORY} reads are kept`, async () => {
      for (let n = 0; n < MAX_HISTORY + 5; n += 1) await repo.add('user-3', articleFor(1000 + n));
      const list = await repo.list('user-3');
      assert.equal(list.length, MAX_HISTORY);
      assert.equal(list.at(-1).title, `Story ${1000 + 5}`);
    });

    test("clear removes only that user's history", async () => {
      assert.equal(await repo.clear('user-1'), 2);
      assert.deepEqual(await repo.list('user-1'), []);
      assert.equal((await repo.list('user-2')).length, 1);
    });
  });
}

repositoryContract('JSON file', async () => {
  const store = new JsonStore(':memory:', { users: [], bookmarks: [], history: [] });
  await store.init();
  return { repo: createHistoryRepository(store) };
});

if (process.env.TEST_MONGODB_URI) {
  repositoryContract('MongoDB', async () => {
    const dbName = `newsflow_test_${Date.now()}`;
    const { client, db } = await connectMongo(process.env.TEST_MONGODB_URI, dbName);
    return {
      repo: await createMongoHistoryRepository(db),
      teardown: async () => {
        await db.dropDatabase();
        await client.close();
      },
    };
  });
}
