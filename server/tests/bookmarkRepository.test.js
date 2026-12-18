import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { JsonStore } from '../src/db/JsonStore.js';
import { connectMongo } from '../src/db/mongo.js';
import { buildArticle } from '../src/utils/article.js';
import { createBookmarkRepository, BookmarkLimitError, MAX_BOOKMARKS } from '../src/repositories/bookmarkRepository.js';
import { createMongoBookmarkRepository } from '../src/repositories/mongoBookmarkRepository.js';

const articleFor = (n) =>
  buildArticle({
    title: `Story ${n}`,
    url: `https://example.com/story/${n}`,
    source: 'Example',
    publishedAt: '2026-12-01T10:00:00Z',
    category: 'science',
  });

/**
 * Both storage implementations must behave the same. The MongoDB suite runs only
 * when TEST_MONGODB_URI is set, and uses its own throwaway database.
 */
function repositoryContract(name, setup) {
  describe(`bookmark repository: ${name}`, () => {
    let repo;
    let teardown;
    before(async () => {
      ({ repo, teardown } = await setup());
    });
    after(() => teardown?.());

    test('add saves a copy of the article with savedAt and without the owner field', async () => {
      const { bookmark, created } = await repo.add('user-1', articleFor(1));
      assert.equal(created, true);
      assert.equal(bookmark.id, articleFor(1).id);
      assert.equal(bookmark.title, 'Story 1');
      assert.ok(bookmark.savedAt);
      assert.equal(bookmark.userId, undefined);
      assert.equal(bookmark._id, undefined);
    });

    test('adding the same article twice keeps a single bookmark', async () => {
      const { created } = await repo.add('user-1', articleFor(1));
      assert.equal(created, false);
      assert.equal((await repo.list('user-1')).length, 1);
    });

    test("list returns only that user's bookmarks, newest first", async () => {
      await sleep(5);
      await repo.add('user-1', articleFor(2));
      await repo.add('user-2', articleFor(3));
      assert.deepEqual(
        (await repo.list('user-1')).map((b) => b.title),
        ['Story 2', 'Story 1'],
      );
      assert.deepEqual(
        (await repo.list('user-2')).map((b) => b.title),
        ['Story 3'],
      );
    });

    test("remove deletes only the given user's bookmark", async () => {
      const id = articleFor(2).id;
      assert.equal(await repo.remove('user-2', id), false);
      assert.equal(await repo.remove('user-1', id), true);
      assert.equal(await repo.remove('user-1', id), false);
      assert.deepEqual(
        (await repo.list('user-1')).map((b) => b.title),
        ['Story 1'],
      );
    });

    test(`a user cannot save more than ${MAX_BOOKMARKS} articles`, async () => {
      for (let n = 0; n < MAX_BOOKMARKS; n += 1) await repo.add('user-3', articleFor(1000 + n));
      await assert.rejects(repo.add('user-3', articleFor(9999)), BookmarkLimitError);
      // Saving one that is already saved is still fine at the limit.
      assert.equal((await repo.add('user-3', articleFor(1000))).created, false);
    });

    test('removeAllForUser deletes every bookmark of that user only', async () => {
      assert.equal(await repo.removeAllForUser('user-3'), MAX_BOOKMARKS);
      assert.deepEqual(await repo.list('user-3'), []);
      assert.equal((await repo.list('user-1')).length, 1);
      assert.equal(await repo.removeAllForUser('nobody'), 0);
    });
  });
}

repositoryContract('JSON file', async () => {
  const store = new JsonStore(':memory:', { users: [], bookmarks: [] });
  await store.init();
  return { repo: createBookmarkRepository(store) };
});

test('bookmark repository: JSON files created before bookmarks existed still work', async () => {
  const store = new JsonStore(':memory:', { users: [] });
  await store.init();
  const repo = createBookmarkRepository(store);
  assert.deepEqual(await repo.list('user-1'), []);
  assert.equal(await repo.remove('user-1', articleFor(1).id), false);
  assert.equal((await repo.add('user-1', articleFor(1))).created, true);
});

if (process.env.TEST_MONGODB_URI) {
  repositoryContract('MongoDB', async () => {
    const dbName = `newsflow_test_${Date.now()}`;
    const { client, db } = await connectMongo(process.env.TEST_MONGODB_URI, dbName);
    return {
      repo: await createMongoBookmarkRepository(db),
      teardown: async () => {
        await db.dropDatabase();
        await client.close();
      },
    };
  });
}
