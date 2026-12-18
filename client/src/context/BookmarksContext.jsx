import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client.js';

const BookmarksContext = createContext(null);

/**
 * The signed-in user's saved articles, shared by every page: the star on each card
 * and the Saved page read the same list. Loaded once after sign-in.
 *
 * Saving and removing are optimistic: the star changes at once, and if the server
 * refuses, the list is reloaded from the server and a short message is shown.
 */
export function BookmarksProvider({ children }) {
  const [bookmarks, setBookmarks] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const pending = useRef(new Set());
  const savedIdsRef = useRef(new Set());

  const savedIds = useMemo(() => new Set(bookmarks.map((b) => b.id)), [bookmarks]);
  savedIdsRef.current = savedIds;

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    api
      .bookmarks(controller.signal)
      .then((data) => {
        setBookmarks(data.bookmarks);
        setError(null);
        setStatus('success');
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err);
        setStatus('error');
      });
    return () => controller.abort();
  }, [reloadKey]);

  // The message disappears on its own after a few seconds.
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(''), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  const toggle = useCallback(
    async (article) => {
      const { id } = article;
      if (pending.current.has(id)) return; // ignore double clicks while a request is running
      pending.current.add(id);
      const wasSaved = savedIdsRef.current.has(id);
      try {
        if (wasSaved) {
          setBookmarks((list) => list.filter((b) => b.id !== id));
          await api.removeBookmark(id);
        } else {
          setBookmarks((list) => [{ ...article, savedAt: new Date().toISOString() }, ...list]);
          const { bookmark } = await api.addBookmark(article);
          setBookmarks((list) => list.map((b) => (b.id === id ? bookmark : b)));
        }
      } catch (err) {
        setMessage(err.message || 'Could not update your saved stories.');
        reload();
      } finally {
        pending.current.delete(id);
      }
    },
    [reload],
  );

  const isSaved = useCallback((id) => savedIds.has(id), [savedIds]);

  const value = useMemo(
    () => ({ bookmarks, status, error, isSaved, toggle, reload }),
    [bookmarks, status, error, isSaved, toggle, reload],
  );

  return (
    <BookmarksContext.Provider value={value}>
      {children}
      {message && (
        <div className="toast" role="alert">
          {message}
        </div>
      )}
    </BookmarksContext.Provider>
  );
}

export function useBookmarks() {
  const ctx = useContext(BookmarksContext);
  if (!ctx) throw new Error('useBookmarks must be used within a BookmarksProvider.');
  return ctx;
}
