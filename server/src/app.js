import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { config } from './config/env.js';
import { CATEGORIES } from './constants/categories.js';
import { createAuthService } from './services/authService.js';
import { requireAuth, loadUser } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createNewsRouter } from './routes/news.routes.js';
import { createUserRouter } from './routes/user.routes.js';
import { createBookmarkRouter } from './routes/bookmark.routes.js';
import { createHistoryRouter } from './routes/history.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(__dirname, '../../client/dist');

/**
 * Builds the Express app. Dependencies are injected from outside (dependency injection),
 * so tests can use an in-memory store and a fake news provider.
 */
export function createApp({ userRepository, bookmarkRepository, historyRepository, newsService }) {
  const app = express();
  const authService = createAuthService({ userRepository, bookmarkRepository, historyRepository });

  if (config.isProduction) app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // News images come from many domains, so https images are allowed.
          'img-src': ["'self'", 'data:', 'https:'],
        },
      },
    }),
  );
  app.use(cors({ origin: config.clientUrl, credentials: true }));
  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());
  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 300,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      skip: () => config.env === 'test',
      message: { error: { message: 'Too many requests. Please slow down.' } },
    }),
  );

  app.get('/api/health', (_req, res) =>
    res.json({ status: 'ok', newsProvider: newsService.providerName, demoMode: newsService.providerName === 'mock' }),
  );
  app.get('/api/categories', (_req, res) => res.json({ categories: CATEGORIES }));

  const authenticated = [requireAuth, loadUser(userRepository)];
  app.use('/api/auth', createAuthRouter({ authService, userRepository }));
  app.use('/api/news', ...authenticated, createNewsRouter({ newsService }));
  app.use('/api/users', ...authenticated, createUserRouter({ userRepository, authService }));
  app.use('/api/bookmarks', ...authenticated, createBookmarkRouter({ bookmarkRepository }));
  app.use('/api/history', ...authenticated, createHistoryRouter({ historyRepository }));
  app.use('/api', notFound);

  // In production, serve the React build from the same server (single origin => cookies just work).
  if (existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST, { maxAge: '1h', index: false }));
    app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
