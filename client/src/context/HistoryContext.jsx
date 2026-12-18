import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';

const HistoryContext = createContext(null);

/**
 * The signed-in user's reading history: which articles were opened, most recent first.
 * Cards use it to look "read"; the History tab lists it. Loaded once after sign-in.
 */
export function HistoryProvider({ children }) {
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    api
      .history(controller.signal)
      .then((data) => {
        setHistory(data.history);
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

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  /** Called when a story is opened. Failing to record it must never get in the reader's way. */
  const markRead = useCallback(
    (article) => {
      setHistory((list) => [
        { ...article, readAt: new Date().toISOString() },
        ...list.filter((e) => e.id !== article.id),
      ]);
      api.markRead(article).catch(reload);
    },
    [reload],
  );

  const clear = useCallback(async () => {
    setHistory([]);
    try {
      await api.clearHistory();
    } catch (err) {
      reload();
      throw err;
    }
  }, [reload]);

  const readIds = useMemo(() => new Set(history.map((e) => e.id)), [history]);
  const isRead = useCallback((id) => readIds.has(id), [readIds]);

  const value = useMemo(
    () => ({ history, status, error, isRead, markRead, clear, reload }),
    [history, status, error, isRead, markRead, clear, reload],
  );

  return <HistoryContext.Provider value={value}>{children}</HistoryContext.Provider>;
}

export function useHistory() {
  const ctx = useContext(HistoryContext);
  if (!ctx) throw new Error('useHistory must be used within a HistoryProvider.');
  return ctx;
}
