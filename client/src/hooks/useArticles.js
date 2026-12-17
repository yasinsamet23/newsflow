import { useCallback, useEffect, useRef, useState } from 'react';

const initialState = { articles: [], status: 'loading', error: null, page: 1, hasMore: false, loadingMore: false, notice: null };

/**
 * Manages a paginated article list: loading, errors, "load more" and cancellation.
 * When fetchPage(page, signal) changes (e.g. the category changed) the list is reset.
 */
export function useArticles(fetchPage) {
  const [state, setState] = useState(initialState);
  const [reloadKey, setReloadKey] = useState(0);
  const moreController = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    moreController.current?.abort();
    setState(initialState);

    fetchPage(1, controller.signal)
      .then((data) =>
        setState({
          ...initialState,
          status: 'success',
          articles: data.articles,
          hasMore: data.hasMore,
          notice: data.failedCategories?.length ? data.failedCategories : null,
        }),
      )
      .catch((error) => {
        if (error.name !== 'AbortError') setState({ ...initialState, status: 'error', error });
      });

    return () => controller.abort();
  }, [fetchPage, reloadKey]);

  const loadMore = useCallback(() => {
    if (state.loadingMore || !state.hasMore) return;
    const nextPage = state.page + 1;
    const controller = new AbortController();
    moreController.current = controller;
    setState((s) => ({ ...s, loadingMore: true }));

    fetchPage(nextPage, controller.signal)
      .then((data) =>
        setState((s) => {
          const seen = new Set(s.articles.map((a) => a.id));
          return {
            ...s,
            articles: [...s.articles, ...data.articles.filter((a) => !seen.has(a.id))],
            page: nextPage,
            hasMore: data.hasMore,
            loadingMore: false,
          };
        }),
      )
      .catch((error) => {
        if (error.name !== 'AbortError') setState((s) => ({ ...s, loadingMore: false, error }));
      });
  }, [fetchPage, state.loadingMore, state.hasMore, state.page]);

  const retry = useCallback(() => setReloadKey((k) => k + 1), []);

  return { ...state, loadMore, retry };
}
