import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, setSessionEndedHandler } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);
  // A one-time message for the sign-in page: { message, tone: 'success' | 'error' }.
  const [flash, setFlash] = useState(null);
  const userRef = useRef(null);
  userRef.current = user;

  // If any request finds the session gone, show the sign-in page instead of a broken one.
  useEffect(() => {
    setSessionEndedHandler(() => {
      if (!userRef.current) return;
      setFlash({ message: 'Your session has ended. Please sign in again.', tone: 'error' });
      setUser(null);
    });
    return () => setSessionEndedHandler(null);
  }, []);

  // Restore the existing session from the cookie on page load.
  useEffect(() => {
    api
      .me()
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setInitializing(false));
  }, []);

  const login = useCallback(async (credentials) => {
    const { user } = await api.login(credentials);
    setUser(user);
    return user;
  }, []);

  const register = useCallback(async (payload) => {
    const { user } = await api.register(payload);
    setUser(user);
    return user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const updateCategories = useCallback(async (categories) => {
    const { user } = await api.updatePreferences(categories);
    setUser(user);
    return user;
  }, []);

  const changePassword = useCallback(async (payload) => {
    const { user } = await api.changePassword(payload);
    setUser(user);
    return user;
  }, []);

  const deleteAccount = useCallback(async (password) => {
    await api.deleteAccount(password);
    setFlash({ message: 'Your account and all of its data were deleted.', tone: 'success' });
    setUser(null);
  }, []);

  const clearFlash = useCallback(() => setFlash(null), []);

  const value = useMemo(
    () => ({
      user,
      initializing,
      flash,
      login,
      register,
      logout,
      updateCategories,
      changePassword,
      deleteAccount,
      clearFlash,
    }),
    [user, initializing, flash, login, register, logout, updateCategories, changePassword, deleteAccount, clearFlash],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider.');
  return ctx;
}
