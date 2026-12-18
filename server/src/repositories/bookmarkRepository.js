/** The most articles one user can save; keeps storage per user bounded. */
export const MAX_BOOKMARKS = 200;

/** Thrown by any bookmark repository when the user has reached MAX_BOOKMARKS. */
export class BookmarkLimitError extends Error {
  constructor() {
    super(`You can save up to ${MAX_BOOKMARKS} articles.`);
    this.name = 'BookmarkLimitError';
  }
}

/** Removes the owner field: the client gets the same shape as a normal article, plus savedAt. */
export function toPublicBookmark({ userId, ...bookmark }) {
  return bookmark;
}

/**
 * Saved articles in the JSON file. Same interface as mongoBookmarkRepository.js:
 *   list(userId), add(userId, article), remove(userId, articleId), removeAllForUser(userId)
 * A bookmark is a copy of the article (id, title, url, ...) plus userId and savedAt,
 * so the Saved page still works after the story has left the news feed.
 */
export function createBookmarkRepository(store) {
  // Files created before bookmarks existed have no "bookmarks" list yet.
  const all = () => store.read().bookmarks ?? [];

  return {
    async list(userId) {
      // New bookmarks are appended, so reversed file order is newest first (no ties on equal timestamps).
      return all()
        .filter((b) => b.userId === userId)
        .reverse()
        .map(toPublicBookmark);
    },

    /** Saving the same article twice is not an error: the existing bookmark is returned. */
    async add(userId, article) {
      return store.update((data) => {
        data.bookmarks ??= [];
        const existing = data.bookmarks.find((b) => b.userId === userId && b.id === article.id);
        if (existing) return { bookmark: toPublicBookmark(existing), created: false };

        const count = data.bookmarks.filter((b) => b.userId === userId).length;
        if (count >= MAX_BOOKMARKS) throw new BookmarkLimitError();

        const bookmark = { ...article, userId, savedAt: new Date().toISOString() };
        data.bookmarks.push(bookmark);
        return { bookmark: toPublicBookmark(bookmark), created: true };
      });
    },

    /** Deletes every bookmark of the user (account deletion); returns how many were removed. */
    async removeAllForUser(userId) {
      return store.update((data) => {
        const before = data.bookmarks?.length ?? 0;
        data.bookmarks = (data.bookmarks ?? []).filter((b) => b.userId !== userId);
        return before - data.bookmarks.length;
      });
    },

    /** Returns true when a bookmark was deleted. */
    async remove(userId, articleId) {
      return store.update((data) => {
        const list = data.bookmarks ?? [];
        const index = list.findIndex((b) => b.userId === userId && b.id === articleId);
        if (index === -1) return false;
        list.splice(index, 1);
        return true;
      });
    },
  };
}
