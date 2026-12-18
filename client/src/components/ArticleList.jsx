import ArticleCard from './ArticleCard.jsx';
import { useCategoryLabel } from '../hooks/useCategories.js';

function SkeletonCard() {
  return (
    <div className="card card--skeleton" aria-hidden="true">
      <div className="card__media shimmer" />
      <div className="card__body">
        <div className="line shimmer" style={{ width: '40%' }} />
        <div className="line line--lg shimmer" />
        <div className="line line--lg shimmer" style={{ width: '75%' }} />
        <div className="line shimmer" style={{ width: '90%' }} />
      </div>
    </div>
  );
}

export function StateMessage({ emoji, title, children, action }) {
  return (
    <div className="state" role="status">
      <div className="state__emoji" aria-hidden="true">{emoji}</div>
      <h2 className="state__title">{title}</h2>
      {children && <p className="state__text">{children}</p>}
      {action}
    </div>
  );
}

/** Handles loading / error / empty / list states in one place. */
export default function ArticleList({
  articles,
  status,
  error,
  hasMore,
  loadingMore,
  loadMore,
  retry,
  featureFirst,
  emptyText,
  showRead = true,
}) {
  const labelFor = useCategoryLabel();

  if (status === 'loading') {
    return (
      <div className="grid" aria-busy="true">
        {Array.from({ length: 6 }, (_, i) => <SkeletonCard key={i} />)}
      </div>
    );
  }

  if (status === 'error') {
    return (
      <StateMessage
        emoji="⚠️"
        title="Couldn't load the news"
        action={<button className="btn btn--primary" onClick={retry}>Try again</button>}
      >
        {error?.message}
      </StateMessage>
    );
  }

  if (articles.length === 0) {
    return <StateMessage emoji="🗞️" title="No articles found">{emptyText}</StateMessage>;
  }

  return (
    <>
      <div className="grid">
        {articles.map((article, i) => (
          <ArticleCard
            key={article.id}
            article={article}
            categoryLabel={labelFor(article.category)}
            featured={featureFirst && i === 0}
            showRead={showRead}
          />
        ))}
      </div>
      {error && <p className="inline-error" role="alert">{error.message}</p>}
      {hasMore && (
        <div className="load-more">
          <button className="btn btn--ghost" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? <><span className="spinner spinner--sm" /> Loading…</> : 'Load more stories'}
          </button>
        </div>
      )}
    </>
  );
}
