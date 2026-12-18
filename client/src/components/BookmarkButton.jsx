import { useBookmarks } from '../context/BookmarksContext.jsx';
import { StarIcon } from './Icons.jsx';

/** The star on an article card. It sits outside the card's link, so clicking it never opens the story. */
export default function BookmarkButton({ article }) {
  const { isSaved, toggle } = useBookmarks();
  const saved = isSaved(article.id);
  const label = saved ? 'Remove from saved stories' : 'Save for later';

  return (
    <button
      type="button"
      className={`bookmark-btn${saved ? ' bookmark-btn--on' : ''}`}
      aria-pressed={saved}
      aria-label={label}
      title={label}
      onClick={() => toggle(article)}
    >
      <StarIcon filled={saved} width={20} height={20} />
    </button>
  );
}
