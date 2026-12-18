import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApiError, api } from '../api/client.js';
import { AuthProvider } from '../context/AuthContext.jsx';
import { GuestRoute } from '../components/RouteGuards.jsx';
import { sampleUser } from '../test/apiMock.js';
import AuthPage from './AuthPage.jsx';

vi.mock('../api/client.js', async () => (await import('../test/apiMock.js')).mockApiModule());

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
          </Route>
          <Route path="/" element={<p>My feed page</p>} />
          <Route path="/interests" element={<p>Interests page</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Sign in', () => {
  test('a successful sign-in opens the feed', async () => {
    api.login.mockResolvedValueOnce({ user: sampleUser });
    const user = userEvent.setup();
    renderAt('/login');

    await user.type(await screen.findByLabelText('Email'), 'jane@example.com');
    await user.type(screen.getByLabelText('Password'), 'secure123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(api.login).toHaveBeenCalledWith({ email: 'jane@example.com', password: 'secure123' });
    expect(await screen.findByText('My feed page')).toBeInTheDocument();
  });

  test('a wrong password shows the error and keeps the form', async () => {
    api.login.mockRejectedValueOnce(new ApiError('Invalid email or password.', 401));
    const user = userEvent.setup();
    renderAt('/login');

    await user.type(await screen.findByLabelText('Email'), 'jane@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong999');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  test('the password can be shown and hidden', async () => {
    const user = userEvent.setup();
    renderAt('/login');
    const password = await screen.findByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });
});

describe('Sign up', () => {
  test('field errors from the server are shown next to the field', async () => {
    api.register.mockRejectedValueOnce(
      new ApiError('Password must contain at least one number.', 400, [
        { field: 'password', message: 'Password must contain at least one number.' },
      ]),
    );
    const user = userEvent.setup();
    renderAt('/register');

    await user.type(await screen.findByLabelText('Full name'), 'Jane Doe');
    await user.type(screen.getByLabelText('Email'), 'jane@example.com');
    await user.type(screen.getByLabelText('Password'), 'onlyletters');
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(await screen.findByText('Password must contain at least one number.')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'false');
  });

  test('a new account goes straight to picking interests', async () => {
    api.register.mockResolvedValueOnce({ user: sampleUser });
    const user = userEvent.setup();
    renderAt('/register');

    await user.type(await screen.findByLabelText('Full name'), 'Jane Doe');
    await user.type(screen.getByLabelText('Email'), 'jane@example.com');
    await user.type(screen.getByLabelText('Password'), 'secure123');
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(api.register).toHaveBeenCalledWith({ name: 'Jane Doe', email: 'jane@example.com', password: 'secure123' });
    expect(await screen.findByText('Interests page')).toBeInTheDocument();
  });
});
