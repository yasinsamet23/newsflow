import { metaFor } from '../constants/categoryMeta.js';

/** Horizontally scrollable category filter (swipeable on mobile). */
export default function CategoryChips({ items, active, onChange, label = 'Category filter' }) {
  return (
    <div className="chips" role="tablist" aria-label={label}>
      {items.map((item) => {
        const selected = item.id === active;
        const meta = item.id === 'all' ? { emoji: '✨', color: 'var(--primary)' } : metaFor(item.id);
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            className={`chip${selected ? ' chip--active' : ''}`}
            style={{ '--cat': meta.color }}
            onClick={() => onChange(item.id)}
          >
            <span aria-hidden="true">{meta.emoji}</span>
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
