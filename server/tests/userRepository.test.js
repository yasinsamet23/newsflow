import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { JsonStore } from '../src/db/JsonStore.js';
import { connectMongo } from '../src/db/mongo.js';
import { createUserRepository, DuplicateEmailError } from '../src/repositories/userRepository.js';
import { createMongoUserRepository } from '../src/repositories/mongoUserRepository.js';

/**
 * Both storage implementations must behave the same. The MongoDB suite runs only
 * when TEST_MONGODB_URI is set, and uses its own throwaway database.
 */
function repositoryContract(name, setup) {
  describe(`user repository: ${name}`, () => {
    let repo;
    let teardown;
    before(async () => {
      ({ repo, teardown } = await setup());
    });
    after(() => teardown?.());

    const input = { name: 'Jane Doe', email: '  Jane@Example.com ', passwordHash: 'hash' };

    test('create returns the user with an id, a normalized email and default categories', async () => {
      const user = await repo.create(input);
      assert.equal(typeof user.id, 'string');
      assert.equal(user.email, 'jane@example.com');
      assert.deepEqual(user.categories, ['general', 'technology']);
      assert.equal(user._id, undefined);
    });

    test('users can be found by id and by email (case-insensitive)', async () => {
      const found = await repo.findByEmail('JANE@example.com');
      assert.equal(found.name, 'Jane Doe');
      assert.deepEqual(await repo.findById(found.id), found);
      assert.equal(await repo.findById('missing'), null);
      assert.equal(await repo.findByEmail('nobody@example.com'), null);
    });

    test('a second user with the same email is rejected', async () => {
      await assert.rejects(repo.create({ ...input, email: 'jane@EXAMPLE.com' }), DuplicateEmailError);
    });

    test('updateCategories saves and returns the updated user', async () => {
      const { id } = await repo.findByEmail(input.email);
      const updated = await repo.updateCategories(id, ['sports']);
      assert.deepEqual(updated.categories, ['sports']);
      assert.deepEqual((await repo.findById(id)).categories, ['sports']);
      assert.equal(await repo.updateCategories('missing', ['sports']), null);
    });

    test('updatePassword saves the new hash and moves tokenVersion on', async () => {
      const { id, tokenVersion } = await repo.findByEmail(input.email);
      const updated = await repo.updatePassword(id, 'new-hash');
      assert.equal(updated.passwordHash, 'new-hash');
      assert.equal(updated.tokenVersion, (tokenVersion ?? 0) + 1);
      assert.equal((await repo.findById(id)).passwordHash, 'new-hash');
      assert.equal(await repo.updatePassword('missing', 'x'), null);
    });

    test('delete removes the user', async () => {
      const { id } = await repo.findByEmail(input.email);
      assert.equal(await repo.delete(id), true);
      assert.equal(await repo.findById(id), null);
      assert.equal(await repo.findByEmail(input.email), null);
      assert.equal(await repo.delete(id), false);
    });
  });
}

repositoryContract('JSON file', async () => {
  const store = new JsonStore(':memory:', { users: [] });
  await store.init();
  return { repo: createUserRepository(store) };
});

if (process.env.TEST_MONGODB_URI) {
  repositoryContract('MongoDB', async () => {
    const dbName = `newsflow_test_${Date.now()}`;
    const { client, db } = await connectMongo(process.env.TEST_MONGODB_URI, dbName);
    return {
      repo: await createMongoUserRepository(db),
      teardown: async () => {
        await db.dropDatabase();
        await client.close();
      },
    };
  });
}
