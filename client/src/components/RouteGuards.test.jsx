import { describe, expect, test, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { api, setSessionEndedHandler } from '../api/client.js';
import { AuthProvider } from '../context/AuthContext.jsx';
import { sampleUser } from '../test/apiMock.js';
import AuthPage from '../pages/AuthPage.jsx';
import { GuestRoute, ProtectedRoute } from './RouteGuards.jsx';

vi.mock('../api/client.js', async () => (await import('../test/apiMock.js')).mockApiModule());

function renderApp(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<AuthPage mode="login" />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/saved" element={<p>Saved page</p>} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Page access', () => {
  test('a visitor who is not signed in is sent to the sign-in page', async () => {
    renderApp('/saved');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.queryByText('Saved page')).not.toBeInTheDocument();
  });

  test('a signed-in user sees the page', async () => {
    api.me.mockResolvedValue({ user: sampleUser });
    renderApp('/saved');
    expect(await screen.findByText('Saved page')).toBeInTheDocument();
  });

  test('when the session ends, the user is sent to sign in with a notice', async () => {
    api.me.mockResolvedValue({ user: sampleUser });
    renderApp('/saved');
    await screen.findByText('Saved page');

    // The API client calls this when any request gets 401 (e.g. signed out in another tab).
    const onSessionEnded = setSessionEndedHandler.mock.calls.at(-1)[0];
    act(() => onSessionEnded());

    expect(await screen.findByText('Your session has ended. Please sign in again.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });
});
