import { memo, useState } from 'react';
import { metaFor } from '../constants/categoryMeta.js';
import { isSafeUrl, timeAgo } from '../utils/format.js';
import BookmarkButton from './BookmarkButton.jsx';

function ArticleCard({ article, categoryLabel, featured = false }) {
  const [imageFailed, setImageFailed] = useState(false);
  const meta = metaFor(article.category);
  const showImage = article.imageUrl && !imageFailed && isSafeUrl(article.imageUrl);
  const href = isSafeUrl(article.url) ? article.url : undefined;

  return (
    <article className={`card${featured ? ' card--featured' : ''}`} style={{ '--cat': meta.color }}>
      <a className="card__link" href={href} target="_blank" rel="noopener noreferrer">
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
