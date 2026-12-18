import { MAX_HISTORY, toPublicEntry } from './historyRepository.js';

const keyOf = (userId, articleId) => `${userId}:${articleId}`;

function toEntry(doc) {
  const { _id, ...rest } = doc;
  return toPublicEntry(rest);
}

/**
 * MongoDB version of the reading history ("history" collection).
 * Same interface and same entry shape as the JSON-file version.
 */
export async function createMongoHistoryRepository(db) {
  const history = db.collection('history');
  await history.createIndex({ userId: 1, readAt: -1 });

  return {
    async list(userId) {
      const docs = await history.find({ userId }).sort({ readAt: -1 }).limit(MAX_HISTORY).toArray();
      return docs.map(toEntry);
    },

    async add(userId, article) {
      const doc = { _id: keyOf(userId, article.id), ...article, userId, readAt: new Date().toISOString() };
      // Reading the same article again only refreshes readAt (one entry per article).
      await history.replaceOne({ _id: doc._id }, doc, { upsert: true });

      // Drop this user's oldest entries beyond the limit.
      const old = await history
        .find({ userId }, { projection: { _id: 1 } })
        .sort({ readAt: -1 })
        .skip(MAX_HISTORY)
        .toArray();
      if (old.length > 0) await history.deleteMany({ _id: { $in: old.map((d) => d._id) } });

      return toEntry(doc);
    },

    async clear(userId) {
      const { deletedCount } = await history.deleteMany({ userId });
      return deletedCount;
    },
  };
}
