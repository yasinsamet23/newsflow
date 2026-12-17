import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCategories } from '../hooks/useCategories.js';
import { metaFor } from '../constants/categoryMeta.js';
import { CheckIcon } from '../components/Icons.jsx';

export default function PreferencesPage() {
  const { user, updateCategories } = useAuth();
  const categories = useCategories();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const isOnboarding = params.has('welcome');

  const [selected, setSelected] = useState(() => new Set(user.categories));
  const [status, setStatus] = useState({ type: 'idle', message: '' });

  const toggle = (id) => {
    setStatus({ type: 'idle', message: '' });
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const unchanged = selected.size === user.categories.length && user.categories.every((c) => selected.has(c));

  const handleSave = async () => {
    setStatus({ type: 'saving', message: '' });
    try {
      // Save selections in on-screen order.
      await updateCategories(categories.map((c) => c.id).filter((id) => selected.has(id)));
      if (isOnboarding) {
        navigate('/', { replace: true });
      } else {
        setStatus({ type: 'success', message: 'Your interests were saved. Your feed is updated.' });
      }
    } catch (err) {
      setStatus({ type: 'error', message: err.message });
    }
  };

  return (
    <>
      <section className="page-header">
        <div>
          <h1 className="page-title">{isOnboarding ? `Welcome, ${user.name.split(' ')[0]}! 🎉` : 'Your Interests'}</h1>
          <p className="page-subtitle">
            {isOnboarding
              ? 'Pick the categories you care about to build your feed.'
              : 'Choose the categories you want to see in your feed.'}
          </p>
        </div>
      </section>

      <div className="pref-grid" role="group" aria-label="Categories">
        {categories.map((c) => {
          const meta = metaFor(c.id);
          const isOn = selected.has(c.id);
          return (
            <button
              key={c.id}
              type="button"
              className={`pref${isOn ? ' pref--on' : ''}`}
              style={{ '--cat': meta.color }}
              aria-pressed={isOn}
              onClick={() => toggle(c.id)}
            >
              <span className="pref__emoji" aria-hidden="true">{meta.emoji}</span>
              <span className="pref__label">{c.label}</span>
              <span className="pref__check" aria-hidden="true">{isOn && <CheckIcon width={16} height={16} />}</span>
            </button>
          );
        })}
      </div>

      <div className="save-bar">
        <div className="save-bar__info" aria-live="polite">
          {status.type === 'success' && <span className="text-success">{status.message}</span>}
          {status.type === 'error' && <span className="text-danger">{status.message}</span>}
          {status.type !== 'success' && status.type !== 'error' &&
            (selected.size === 0 ? (
              <span className="text-danger">Please select at least one category.</span>
            ) : (
              <span>{selected.size} {selected.size === 1 ? 'category' : 'categories'} selected</span>
            ))}
        </div>
        <button
          type="button"
          className="btn btn--primary"
          onClick={handleSave}
          disabled={selected.size === 0 || status.type === 'saving' || (unchanged && !isOnboarding)}
        >
          {status.type === 'saving' ? 'Saving…' : isOnboarding ? 'Build my feed' : 'Save'}
        </button>
      </div>
    </>
  );
}
