import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useBookmarks } from '../context/BookmarksContext.jsx';
import { useHistory } from '../context/HistoryContext.jsx';
import ArticleList, { StateMessage } from '../components/ArticleList.jsx';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function Tabs() {
  return (
    <nav className="tabs" aria-label="Saved and history">
      <NavLink to="/saved" end className="tabs__link">Saved</NavLink>
      <NavLink to="/saved/history" className="tabs__link">History</NavLink>
    </nav>
  );
}

function SavedList() {
  const { bookmarks, status, error, reload } = useBookmarks();

  if (status === 'success' && bookmarks.length === 0) {
    return (
      <StateMessage
        emoji="⭐"
        title="No saved stories yet"
        action={<Link className="btn btn--primary" to="/explore">Explore the news</Link>}
      >
        Tap the star on any story to save it here.
      </StateMessage>
    );
  }
  return (
    <ArticleList
      articles={bookmarks}
      status={status}
      error={status === 'error' ? error : null}
      hasMore={false}
      retry={reload}
    />
  );
}

function HistoryList() {
  const { history, status, error, reload, clear } = useHistory();
  const [clearError, setClearError] = useState('');

  if (status === 'success' && history.length === 0) {
    return (
      <StateMessage emoji="🕘" title="No reading history">
        Stories you open appear here, so you can find them again.
      </StateMessage>
    );
  }

  const handleClear = async () => {
    if (!window.confirm('Clear your whole reading history? This cannot be undone.')) return;
    setClearError('');
    try {
      await clear();
    } catch (err) {
      setClearError(err.message);
    }
  };

  return (
    <>
      {status === 'success' && (
        <div className="history-bar">
          <p className="history-bar__text">
            {plural(history.length, 'story', 'stories')} opened recently. Only the last 100 are kept, and only you can
            see them.
          </p>
          <button type="button" className="btn btn--ghost btn--sm" onClick={handleClear}>
            Clear history
          </button>
        </div>
      )}
      {clearError && <p className="inline-error" role="alert">{clearError}</p>}
      <ArticleList
        articles={history}
        status={status}
        error={status === 'error' ? error : null}
        hasMore={false}
        retry={reload}
        showRead={false}
      />
    </>
  );
}

export default function SavedPage({ tab = 'saved' }) {
  const { bookmarks, status } = useBookmarks();
  const subtitle =
    tab === 'history'
      ? 'Stories you opened recently.'
      : status === 'success' && bookmarks.length > 0
        ? `${plural(bookmarks.length, 'story', 'stories')} saved to read later.`
        : 'Stories you save to read later appear here.';

  return (
    <>
      <section className="page-header">
        <div>
          <h1 className="page-title">{tab === 'history' ? 'History' : 'Saved'}</h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>
      </section>
      <Tabs />
      {tab === 'history' ? <HistoryList /> : <SavedList />}
    </>
  );
}
