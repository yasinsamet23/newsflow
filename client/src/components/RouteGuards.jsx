import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function FullPageLoader() {
  return (
    <div className="full-page-loader" role="status" aria-live="polite">
      <span className="spinner" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

/** Pages that only signed-in users can access. */
export function ProtectedRoute() {
  const { user, initializing, flash } = useAuth();
  const location = useLocation();
  if (initializing) return <FullPageLoader />;
  // After the account was deleted there is no page to come back to; after a session ended,
  // signing in again returns to the same page.
  const deleted = flash?.tone === 'success';
  if (!user) return <Navigate to="/login" replace state={deleted ? undefined : { from: location.pathname }} />;
  return <Outlet />;
}

/**
 * Sign-in/sign-up pages: this is the only place that redirects once a session starts.
 * The target comes from location.state.redirectTo (welcome flow after sign-up) or
 * state.from (when coming from a protected page); otherwise the feed.
 */
export function GuestRoute() {
  const { user, initializing } = useAuth();
  const location = useLocation();
  if (initializing) return <FullPageLoader />;
  if (user) return <Navigate to={location.state?.redirectTo || location.state?.from || '/'} replace />;
  return <Outlet />;
}
