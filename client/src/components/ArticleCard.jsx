import { memo, useState } from 'react';
import { metaFor } from '../constants/categoryMeta.js';
import { isSafeUrl, timeAgo } from '../utils/format.js';
import BookmarkButton from './BookmarkButton.jsx';
import { useHistory } from '../context/HistoryContext.jsx';

function ArticleCard({ article, categoryLabel, featured = false, showRead = true }) {
  const [imageFailed, setImageFailed] = useState(false);
  const { isRead, markRead } = useHistory();
  const read = showRead && isRead(article.id);
  const meta = metaFor(article.category);
  const showImage = article.imageUrl && !imageFailed && isSafeUrl(article.imageUrl);
  const href = isSafeUrl(article.url) ? article.url : undefined;

  return (
    <article
      className={`card${featured ? ' card--featured' : ''}${read ? ' card--read' : ''}`}
      style={{ '--cat': meta.color }}
    >
      <a
        className="card__link"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => markRead(article)}
        // Middle click also opens the story in a new tab.
        onAuxClick={(e) => e.button === 1 && markRead(article)}
      >
        <div className="card__media">
          {showImage ? (
            <img
              src={article.imageUrl}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="card__placeholder" aria-hidden="true">{meta.emoji}</div>
          )}
          {article.category && <span className="badge">{categoryLabel}</span>}
        </div>
        <div className="card__body">
          <div className="card__meta">
            {article.source && <span className="card__source">{article.source}</span>}
            {article.publishedAt && (
              <time dateTime={article.publishedAt}>{timeAgo(article.publishedAt)}</time>
            )}
            {read && <span className="card__read">✓ Read</span>}
          </div>
          <h3 className="card__title">{article.title}</h3>
          {article.description && <p className="card__desc">{article.description}</p>}
        </div>
      </a>
      <BookmarkButton article={article} />
    </article>
  );
}

export default memo(ArticleCard);
