import { useState } from 'react';
import { EyeIcon, EyeOffIcon } from './Icons.jsx';

/** A labelled form field with an error or hint line below it. */
export function Field({ id, label, error, hint, children }) {
  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <p className="field__error" id={`${id}-msg`}>{error}</p>
      ) : (
        hint && <p className="field__hint" id={`${id}-msg`}>{hint}</p>
      )}
    </div>
  );
}

/** A password input with a show/hide button. Extra props go to the <input>. */
export function PasswordInput({ id, error, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="input-group">
      <input
        id={id}
        name={id}
        type={visible ? 'text' : 'password'}
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-msg`}
        {...props}
      />
      <button
        type="button"
        className="input-group__btn"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? <EyeOffIcon width={20} height={20} /> : <EyeIcon width={20} height={20} />}
      </button>
    </div>
  );
}
