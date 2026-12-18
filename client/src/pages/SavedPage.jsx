import { Link } from 'react-router-dom';
import { useBookmarks } from '../context/BookmarksContext.jsx';
import ArticleList, { StateMessage } from '../components/ArticleList.jsx';

export default function SavedPage() {
  const { bookmarks, status, error, reload } = useBookmarks();
  const count = bookmarks.length;

  return (
    <>
      <section className="page-header">
        <div>
          <h1 className="page-title">Saved</h1>
          <p className="page-subtitle">
            {status === 'success' && count > 0
              ? `${count} ${count === 1 ? 'story' : 'stories'} saved to read later.`
              : 'Stories you save to read later appear here.'}
          </p>
        </div>
      </section>

      {status === 'success' && count === 0 ? (
        <StateMessage
          emoji="⭐"
          title="No saved stories yet"
          action={<Link className="btn btn--primary" to="/explore">Explore the news</Link>}
        >
          Tap the star on any story to save it here.
        </StateMessage>
      ) : (
        <ArticleList
          articles={bookmarks}
          status={status}
          error={status === 'error' ? error : null}
          hasMore={false}
          retry={reload}
        />
      )}
    </>
  );
}
