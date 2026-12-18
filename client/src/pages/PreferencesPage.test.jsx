import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { api } from '../api/client.js';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ProtectedRoute } from '../components/RouteGuards.jsx';
import { sampleUser } from '../test/apiMock.js';
import PreferencesPage from './PreferencesPage.jsx';

vi.mock('../api/client.js', async () => (await import('../test/apiMock.js')).mockApiModule());

function renderPage(path = '/interests') {
  api.me.mockResolvedValue({ user: sampleUser });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          {/* As in the app: the page only renders once the signed-in user is known. */}
          <Route element={<ProtectedRoute />}>
            <Route path="/interests" element={<PreferencesPage />} />
            <Route path="/" element={<p>My feed page</p>} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Interests page', () => {
  test("the user's current interests are selected and Save waits for a change", async () => {
    renderPage();
    expect(await screen.findByRole('button', { name: 'Top Stories' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Technology' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Sports' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  test('saving sends the choices in on-screen order and confirms', async () => {
    api.updatePreferences.mockImplementation((categories) => Promise.resolve({ user: { ...sampleUser, categories } }));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Sports' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(api.updatePreferences).toHaveBeenCalledWith(['general', 'technology', 'sports']);
    expect(await screen.findByText(/your interests were saved/i)).toBeInTheDocument();
  });

  test('at least one category must stay selected', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Top Stories' }));
    await user.click(screen.getByRole('button', { name: 'Technology' }));
    expect(screen.getByText('Please select at least one category.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  test('after sign-up the page welcomes the user and then opens the feed', async () => {
    api.updatePreferences.mockResolvedValue({ user: sampleUser });
    const user = userEvent.setup();
    renderPage('/interests?welcome=1');

    expect(await screen.findByRole('heading', { name: /welcome, jane/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Build my feed' }));
    expect(await screen.findByText('My feed page')).toBeInTheDocument();
  });
});
