import { BookmarkLimitError, MAX_BOOKMARKS, toPublicBookmark } from './bookmarkRepository.js';

const DUPLICATE_KEY = 11000;

// One user can save an article only once: the key itself makes the pair unique.
const keyOf = (userId, articleId) => `${userId}:${articleId}`;

function toBookmark(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return toPublicBookmark(rest);
}

/**
 * MongoDB version of the bookmark repository ("bookmarks" collection).
 * Same interface and same bookmark shape as the JSON-file version.
 */
export async function createMongoBookmarkRepository(db) {
  const bookmarks = db.collection('bookmarks');
  // Serves "this user's bookmarks, newest first" without scanning the collection.
  await bookmarks.createIndex({ userId: 1, savedAt: -1 });

  const findOne = (userId, articleId) => bookmarks.findOne({ _id: keyOf(userId, articleId) });

  return {
    async list(userId) {
      const docs = await bookmarks.find({ userId }).sort({ savedAt: -1 }).limit(MAX_BOOKMARKS).toArray();
      return docs.map(toBookmark);
    },

    async add(userId, article) {
      const existing = await findOne(userId, article.id);
      if (existing) return { bookmark: toBookmark(existing), created: false };

      if ((await bookmarks.countDocuments({ userId })) >= MAX_BOOKMARKS) throw new BookmarkLimitError();

      const doc = { _id: keyOf(userId, article.id), ...article, userId, savedAt: new Date().toISOString() };
      try {
        await bookmarks.insertOne(doc);
        return { bookmark: toBookmark(doc), created: true };
      } catch (err) {
        // The same article saved twice at the same moment (e.g. a double click).
        if (err.code === DUPLICATE_KEY) return { bookmark: toBookmark(await findOne(userId, article.id)), created: false };
        throw err;
      }
    },

    async removeAllForUser(userId) {
      const { deletedCount } = await bookmarks.deleteMany({ userId });
      return deletedCount;
    },

    async remove(userId, articleId) {
      const { deletedCount } = await bookmarks.deleteOne({ _id: keyOf(userId, articleId) });
      return deletedCount === 1;
    },
  };
}
