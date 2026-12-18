/** Only the most recent reads are kept; older entries are deleted automatically (data minimization). */
export const MAX_HISTORY = 100;

/** Removes the owner field: the client gets the same shape as a normal article, plus readAt. */
export function toPublicEntry({ userId, ...entry }) {
  return entry;
}

/**
 * Reading history in the JSON file. Same interface as mongoHistoryRepository.js:
 *   list(userId), add(userId, article), clear(userId)
 * An entry is a copy of the article plus userId and readAt. Opening an article again
 * moves it to the top instead of adding a second entry.
 */
export function createHistoryRepository(store) {
  const all = () => store.read().history ?? [];

  return {
    async list(userId) {
      // Entries are appended when read, so reversed file order is most recent first.
      return all()
        .filter((e) => e.userId === userId)
        .reverse()
        .map(toPublicEntry);
    },

    async add(userId, article) {
      return store.update((data) => {
        data.history ??= [];
        data.history = data.history.filter((e) => !(e.userId === userId && e.id === article.id));
        const entry = { ...article, userId, readAt: new Date().toISOString() };
        data.history.push(entry);

        // Drop this user's oldest entries beyond the limit.
        let extra = data.history.filter((e) => e.userId === userId).length - MAX_HISTORY;
        if (extra > 0) {
          data.history = data.history.filter((e) => e.userId !== userId || extra-- <= 0);
        }
        return toPublicEntry(entry);
      });
    },

    /** Deletes the user's whole history ("Clear history" and account deletion); returns how many were removed. */
    async clear(userId) {
      return store.update((data) => {
        const before = data.history?.length ?? 0;
        data.history = (data.history ?? []).filter((e) => e.userId !== userId);
        return before - data.history.length;
      });
    },
  };
}
