import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../hooks/useTheme.js';
import { useDemoMode } from '../hooks/useDemoMode.js';
import {
  CompassIcon,
  HomeIcon,
  LogoMark,
  LogoutIcon,
  MoonIcon,
  SettingsIcon,
  SlidersIcon,
  StarIcon,
  SunIcon,
} from './Icons.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'My Feed', Icon: HomeIcon, end: true },
  { to: '/explore', label: 'Explore', Icon: CompassIcon },
  { to: '/saved', label: 'Saved', Icon: StarIcon },
  { to: '/interests', label: 'Interests', Icon: SlidersIcon },
  { to: '/account', label: 'Account', Icon: SettingsIcon },
];

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const label = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  return (
    <button type="button" className="icon-btn" onClick={toggle} aria-label={label} title={label}>
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="NewsFlow home">
      <LogoMark />
      <span>NewsFlow</span>
    </Link>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const demoMode = useDemoMode();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">Skip to content</a>
      <header className="topbar">
        <div className="container topbar__inner">
          <Brand />
          <nav className="topnav" aria-label="Main menu">
            {NAV_ITEMS.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end} className="topnav__link">
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="topbar__actions">
            <ThemeToggle />
            <NavLink to="/account" className="user-chip" title="Account settings" aria-label="Account settings">
              <span className="avatar" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
              <span className="user-chip__name">{user.name.split(' ')[0]}</span>
            </NavLink>
            <button type="button" className="icon-btn" onClick={handleLogout} aria-label="Sign out" title="Sign out">
              <LogoutIcon />
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="container main">
        {demoMode && (
          <div className="demo-banner" role="status">
            <strong>Demo mode:</strong> no news API key is configured, so sample articles are shown. Add{' '}
            <code>NEWSAPI_KEY</code> or <code>GUARDIAN_API_KEY</code> to <code>server/.env</code> and restart the
            server to see real news.
          </div>
        )}
        <Outlet />
      </main>

      {/* Bottom navigation bar on mobile for easy thumb reach */}
      <nav className="bottomnav" aria-label="Mobile menu">
        {NAV_ITEMS.map(({ to, label, Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="bottomnav__link">
            <Icon />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
