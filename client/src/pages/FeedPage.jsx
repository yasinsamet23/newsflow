import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useArticles } from '../hooks/useArticles.js';
import { useCategoryLabel } from '../hooks/useCategories.js';
import ArticleList from '../components/ArticleList.jsx';
import CategoryChips from '../components/CategoryChips.jsx';
import { greeting, longDate } from '../utils/format.js';

export default function FeedPage() {
  const { user } = useAuth();
  const labelFor = useCategoryLabel();
  const [selected, setSelected] = useState('all');

  // If preferences changed and the selected category is gone, fall back to "All".
  const active = selected === 'all' || user.categories.includes(selected) ? selected : 'all';

  const chips = useMemo(
    () => [{ id: 'all', label: 'All' }, ...user.categories.map((id) => ({ id, label: labelFor(id) }))],
    [user.categories, labelFor],
  );

  // The personal feed is built from the user's preferences stored on the server.
  const categoriesKey = user.categories.join(',');
  const fetchPage = useCallback(
    (page, signal) => (active === 'all' ? api.feed({ page }, signal) : api.news({ category: active, page }, signal)),
    // categoriesKey: refetch the feed when preferences are updated
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active, categoriesKey],
  );
  const list = useArticles(fetchPage);

  return (
    <>
      <section className="page-header">
        <div>
          <p className="eyebrow">{longDate()}</p>
          <h1 className="page-title">
            {greeting()}, {user.name.split(' ')[0]} 👋
          </h1>
          <p className="page-subtitle">Stories picked for you, based on your interests.</p>
        </div>
        <Link to="/interests" className="btn btn--ghost btn--sm">Edit interests</Link>
      </section>

      <CategoryChips items={chips} active={active} onChange={setSelected} label="Feed filter" />

      {list.notice && (
        <p className="notice" role="status">
          Some categories couldn't be loaded right now: {list.notice.map(labelFor).join(', ')}
        </p>
      )}

      <ArticleList {...list} featureFirst emptyText="There are no stories in your selected categories right now." />
    </>
  );
}
