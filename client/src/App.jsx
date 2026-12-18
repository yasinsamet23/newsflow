import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { BookmarksProvider } from './context/BookmarksContext.jsx';
import { HistoryProvider } from './context/HistoryContext.jsx';
import { GuestRoute, ProtectedRoute } from './components/RouteGuards.jsx';
import Layout from './components/Layout.jsx';
import AuthPage from './pages/AuthPage.jsx';
import FeedPage from './pages/FeedPage.jsx';
import ExplorePage from './pages/ExplorePage.jsx';
import PreferencesPage from './pages/PreferencesPage.jsx';
import SavedPage from './pages/SavedPage.jsx';
import AccountPage from './pages/AccountPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route
              element={
                <BookmarksProvider>
                  <HistoryProvider>
                    <Layout />
                  </HistoryProvider>
                </BookmarksProvider>
              }
            >
              <Route index element={<FeedPage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/saved" element={<SavedPage tab="saved" />} />
              <Route path="/saved/history" element={<SavedPage tab="history" />} />
              <Route path="/interests" element={<PreferencesPage />} />
              <Route path="/account" element={<AccountPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
