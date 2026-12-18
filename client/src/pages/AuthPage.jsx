import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Brand, ThemeToggle } from '../components/Layout.jsx';
import { Field, PasswordInput } from '../components/FormField.jsx';

const COPY = {
  login: {
    title: 'Welcome back',
    subtitle: 'Sign in to continue to your personal news feed.',
    submit: 'Sign in',
    switchText: "Don't have an account?",
    switchLink: { to: '/register', label: 'Sign up' },
  },
  register: {
    title: 'Create your account',
    subtitle: 'Pick your interests and get a news feed made just for you.',
    submit: 'Sign up',
    switchText: 'Already have an account?',
    switchLink: { to: '/login', label: 'Sign in' },
  },
};

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const copy = COPY[mode];
  const { login, register, flash, clearFlash } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setFieldErrors((errs) => ({ ...errs, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearFlash();
    setFormError('');
    setFieldErrors({});
    setSubmitting(true);
    try {
      if (isRegister) {
        // Send new users to interest selection once the session starts (see GuestRoute).
        navigate(location.pathname, { replace: true, state: { redirectTo: '/interests?welcome=1' } });
        await register(form);
      } else {
        await login({ email: form.email, password: form.password });
      }
    } catch (err) {
      const byField = Object.fromEntries((err.details ?? []).filter((d) => d.field).map((d) => [d.field, d.message]));
      if (Object.keys(byField).length) setFieldErrors(byField);
      else setFormError(err.message);
      setSubmitting(false);
    }
  };

  const aria = (id) => ({ 'aria-invalid': Boolean(fieldErrors[id]), 'aria-describedby': `${id}-msg` });

  return (
    <div className="auth">
      <div className="auth__top">
        <Brand />
        <ThemeToggle />
      </div>

      <div className="auth__card">
        <h1 className="auth__title">{copy.title}</h1>
        <p className="auth__subtitle">{copy.subtitle}</p>

        {flash && (
          <div className={`alert${flash.tone === 'success' ? ' alert--success' : ''}`} role="status">
            {flash.message}
          </div>
        )}
        {formError && <div className="alert" role="alert">{formError}</div>}

        <form onSubmit={handleSubmit} noValidate>
          {isRegister && (
            <Field id="name" label="Full name" error={fieldErrors.name}>
              <input id="name" name="name" autoComplete="name" value={form.name} onChange={update} required {...aria('name')} />
            </Field>
          )}

          <Field id="email" label="Email" error={fieldErrors.email}>
            <input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={form.email}
              onChange={update}
              required
              {...aria('email')}
            />
          </Field>

          <Field
            id="password"
            label="Password"
            error={fieldErrors.password}
            hint={isRegister ? 'At least 8 characters, with at least one letter and one number.' : undefined}
          >
            <PasswordInput
              id="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={form.password}
              onChange={update}
              required
              error={fieldErrors.password}
            />
          </Field>

          <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
            {submitting ? <><span className="spinner spinner--sm" /> Please wait…</> : copy.submit}
          </button>
        </form>

        <p className="auth__switch">
          {copy.switchText} <Link to={copy.switchLink.to}>{copy.switchLink.label}</Link>
        </p>
      </div>
    </div>
  );
}
