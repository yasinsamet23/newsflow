import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useBookmarks } from '../context/BookmarksContext.jsx';
import { Field, PasswordInput } from '../components/FormField.jsx';

const memberSince = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

/** Turns the server's field-level errors into { field: message }; other errors go to `form`. */
function toErrors(err) {
  const byField = Object.fromEntries((err.details ?? []).filter((d) => d.field).map((d) => [d.field, d.message]));
  return Object.keys(byField).length ? byField : { form: err.message };
}

function ChangePasswordForm() {
  const { changePassword } = useAuth();
  const empty = { currentPassword: '', newPassword: '', confirmPassword: '' };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');

  const update = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((errs) => ({ ...errs, [name]: undefined, form: undefined }));
    setStatus('idle');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.newPassword !== form.confirmPassword) {
      setErrors({ confirmPassword: 'The new passwords do not match.' });
      return;
    }
    setStatus('saving');
    setErrors({});
    try {
      await changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      setForm(empty);
      setStatus('success');
    } catch (err) {
      setErrors(toErrors(err));
      setStatus('idle');
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {errors.form && <div className="alert" role="alert">{errors.form}</div>}
      {status === 'success' && (
        <div className="alert alert--success" role="status">
          Your password was changed. Other devices were signed out.
        </div>
      )}

      <Field id="currentPassword" label="Current password" error={errors.currentPassword}>
        <PasswordInput
          id="currentPassword"
          autoComplete="current-password"
          value={form.currentPassword}
          onChange={update}
          error={errors.currentPassword}
          required
        />
      </Field>
      <Field
        id="newPassword"
        label="New password"
        error={errors.newPassword}
        hint="At least 8 characters, with at least one letter and one number."
      >
        <PasswordInput
          id="newPassword"
          autoComplete="new-password"
          value={form.newPassword}
          onChange={update}
          error={errors.newPassword}
          required
        />
      </Field>
      <Field id="confirmPassword" label="Confirm new password" error={errors.confirmPassword}>
        <PasswordInput
          id="confirmPassword"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={update}
          error={errors.confirmPassword}
          required
        />
      </Field>

      <button
        type="submit"
        className="btn btn--primary"
        disabled={status === 'saving' || !form.currentPassword || !form.newPassword || !form.confirmPassword}
      >
        {status === 'saving' ? 'Saving…' : 'Change password'}
      </button>
    </form>
  );
}

function DeleteAccount() {
  const { deleteAccount } = useAuth();
  const { bookmarks } = useBookmarks();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [deleting, setDeleting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setDeleting(true);
    setErrors({});
    try {
      // On success the session ends and the app shows the sign-in page.
      await deleteAccount(password);
    } catch (err) {
      setErrors(toErrors(err));
      setDeleting(false);
    }
  };

  const cancel = () => {
    setOpen(false);
    setPassword('');
    setErrors({});
  };

  if (!open) {
    return (
      <button type="button" className="btn btn--danger" onClick={() => setOpen(true)}>
        Delete my account
      </button>
    );
  }

  const saved = bookmarks.length;
  return (
    <form onSubmit={handleSubmit} noValidate>
      <p className="panel__text">
        This permanently deletes your account, your interests, your reading history
        {saved > 0 ? ` and your ${saved} saved ${saved === 1 ? 'story' : 'stories'}` : ' and your saved stories'}.
        This cannot be undone.
      </p>
      {errors.form && <div className="alert" role="alert">{errors.form}</div>}
      <Field id="password" label="Enter your password to confirm" error={errors.password}>
        <PasswordInput
          id="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setErrors({});
          }}
          error={errors.password}
          required
          autoFocus
        />
      </Field>
      <div className="panel__actions">
        <button type="submit" className="btn btn--danger" disabled={deleting || !password}>
          {deleting ? 'Deleting…' : 'Permanently delete my account'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={cancel} disabled={deleting}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function AccountPage() {
  const { user } = useAuth();

  return (
    <>
      <section className="page-header">
        <div>
          <h1 className="page-title">Account</h1>
          <p className="page-subtitle">Manage your password and your data.</p>
        </div>
      </section>

      <div className="panels">
        <section className="panel" aria-labelledby="profile-title">
          <h2 className="panel__title" id="profile-title">Profile</h2>
          <dl className="profile">
            <dt>Name</dt>
            <dd>{user.name}</dd>
            <dt>Email</dt>
            <dd>{user.email}</dd>
            {user.createdAt && (
              <>
                <dt>Member since</dt>
                <dd>{memberSince.format(new Date(user.createdAt))}</dd>
              </>
            )}
          </dl>
        </section>

        <section className="panel" aria-labelledby="password-title">
          <h2 className="panel__title" id="password-title">Change password</h2>
          <p className="panel__text">For your security, changing the password signs you out on every other device.</p>
          <ChangePasswordForm />
        </section>

        <section className="panel panel--danger" aria-labelledby="delete-title">
          <h2 className="panel__title" id="delete-title">Delete account</h2>
          <p className="panel__text">
            Your account and everything stored about you are removed from our database right away.
          </p>
          <DeleteAccount />
        </section>
      </div>
    </>
  );
}
