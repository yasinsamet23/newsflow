import { useCallback, useState } from 'react';
import { api } from '../api/client.js';
import { useArticles } from '../hooks/useArticles.js';
import { useCategories } from '../hooks/useCategories.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import ArticleList from '../components/ArticleList.jsx';
import CategoryChips from '../components/CategoryChips.jsx';
import { CloseIcon, SearchIcon } from '../components/Icons.jsx';

export default function ExplorePage() {
  const categories = useCategories();
  const [category, setCategory] = useState('general');
  const [query, setQuery] = useState('');
  const q = useDebouncedValue(query.trim(), 450);
  const searching = q.length >= 2;

  const fetchPage = useCallback(
    (page, signal) => (searching ? api.news({ q, page }, signal) : api.news({ category, page }, signal)),
    [searching, q, category],
  );
  const list = useArticles(fetchPage);

  return (
    <>
      <section className="page-header">
        <div>
          <h1 className="page-title">Explore</h1>
          <p className="page-subtitle">Browse every category or search the news.</p>
        </div>
      </section>

      <form className="search" role="search" onSubmit={(e) => e.preventDefault()}>
        <SearchIcon className="search__icon" />
        <input
          type="search"
          placeholder="Search news…"
          aria-label="Search news"
          value={query}
          maxLength={100}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button type="button" className="search__clear" onClick={() => setQuery('')} aria-label="Clear search">
            <CloseIcon width={18} height={18} />
          </button>
        )}
      </form>

      {searching ? (
        <p className="result-info">Results for “{q}”</p>
      ) : (
        <CategoryChips items={categories} active={category} onChange={setCategory} />
      )}

      <ArticleList {...list} emptyText={searching ? 'No stories match your search.' : 'There are no stories in this category right now.'} />
    </>
  );
}
