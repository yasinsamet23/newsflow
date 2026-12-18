# NewsFlow: A Personalized News Feed

NewsFlow is a news app built with Node.js (Express) and React. Users sign up, pick their interests and get their own feed made from those categories. The interface is designed to work on phones, tablets and desktops.

## Live demo

**https://newsflow-01x8.onrender.com**

Sign up with any email to try it. No API key or setup is needed.

> The demo runs on Render's free plan, which puts the server to sleep after 15 minutes without visitors. The first visit after that can take up to a minute to load; after that it is fast.

The live demo gets real news from The Guardian and stores users in MongoDB Atlas. All keys and the database address are kept in Render's environment settings, not in this repository.

## Features

| Requirement | How it's met |
|---|---|
| Browse by category | Top Stories, Technology, Business, Sports, Science, Health, Entertainment (**Explore** page) |
| Personalize the feed | Pick categories on the **Interests** page. Choices are saved to the user on the server, and the **My Feed** page is built from them |
| Dynamic news source | NewsAPI.org (primary) with The Guardian as an automatic backup. Configure in `.env` |
| Secure sign-up/sign-in | bcrypt password hashing, JWT in an httpOnly cookie, rate limiting, input validation |
| API key security | The key lives only in the server's `.env` file and is never sent to the browser. The client fetches news through the backend |
| Save for later | A star on every story saves it to the **Saved** page. Bookmarks belong to the user's account, so they are there on any device |
| Reading history | Opened stories are dimmed and marked "✓ Read". The **History** tab (next to Saved) lists the last 100 opened stories and can be cleared at any time |
| Account and data control | On the **Account** page users can change their password (other devices are signed out) or delete their account, which removes the user, their saved articles and their reading history from the database |
| Clean, modern UI | Light/dark theme, skeleton loading, a featured story card, news search |
| **Responsive** | Mobile-first CSS, bottom navigation bar on mobile, swipeable category chips, 1/2/3-column grid |

## Getting started

Requirement: Node.js 20 or later.

```bash
# 1) Install dependencies (root + server + client)
npm run install:all

# 2) Set up environment variables
cp server/.env.example server/.env
#   - JWT_SECRET: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
#   - NEWSAPI_KEY: get a free key at https://newsapi.org/register

# 3) Start in development mode (API :5000 + React :5173)
npm run dev
```

Open http://localhost:5173 in your browser.

> If `NEWSAPI_KEY` is left empty, the app automatically falls back to a **demo data** provider, so you can try the whole flow without a key.
>
> NewsAPI's free plan only allows requests from `localhost`. In production, use a paid plan or `NEWS_PROVIDER=guardian`.

### Production (single server)

```bash
npm run build                    # React build -> client/dist
NODE_ENV=production npm start    # Express serves both the API and the built UI
```

### Tests

```bash
npm test             # everything: server and client tests
npm run test:server  # 53 API/service/repository tests with node:test + supertest
npm run test:client  # 30 component tests with Vitest + React Testing Library
```

The client tests render components in a simulated browser (jsdom) with the API mocked, and use them the way a user would: typing into the sign-in form, starring a story, opening it, picking interests. They cover sign-in/sign-up errors, redirects for signed-out users, the "session ended" flow, saving and read markers on cards, and the list's loading/error/empty states. No server or API key is needed.

The MongoDB repository tests (users, bookmarks and reading history) also run when a test database is given (a throwaway database is created and dropped):

```bash
TEST_MONGODB_URI="mongodb+srv://..." npm run test:server
```

### User storage

| `MONGODB_URI` in `server/.env` | Where users, saved articles and reading history are stored |
|---|---|
| Empty (default) | `server/data/db.json`, nothing to install |
| Set | MongoDB (for example a free MongoDB Atlas cluster), in the `users`, `bookmarks` and `history` collections |

The server prints which one it uses on startup, for example `[server] storage: MongoDB (database: newsflow)`. Both implementations share one interface, so no other code changes between them.

## Architecture

```
NewsFlow/
├── server/                      Node.js + Express API
│   ├── src/
│   │   ├── config/env.js        Environment variables (single, validated entry point)
│   │   ├── constants/           Category list (single source of truth)
│   │   ├── db/                  JsonStore (atomic, queued file writes), MongoDB connection
│   │   ├── repositories/        Data access layer (Repository pattern) for users, bookmarks and history: JSON file | MongoDB
│   │   ├── services/
│   │   │   ├── authService.js   Sign-up/sign-in business logic
│   │   │   └── news/
│   │   │       ├── newsService.js     Caching, feed merging, de-duplication
│   │   │       ├── providerFactory.js Provider selection (Strategy pattern)
│   │   │       └── providers/         newsapi | guardian | mock | fallback
│   │   ├── middleware/          auth, validate (zod), errorHandler
│   │   ├── validation/          Request schemas
│   │   ├── routes/              auth, news, users, bookmarks, history
│   │   ├── app.js               App factory (dependency injection)
│   │   └── index.js             Entry point
│   └── tests/
└── client/                      React (Vite)
    └── src/
        ├── api/client.js        Single API layer
        ├── context/             AuthContext (session), BookmarksContext (saved articles), HistoryContext (reading history)
        ├── hooks/               useArticles (pagination/cancellation), useCategories, useTheme…
        ├── components/          Layout, ArticleCard, BookmarkButton, ArticleList, FormField, CategoryChips, RouteGuards
        ├── pages/               My Feed, Explore, Saved/History, Interests, Account, Sign in/Sign up
        ├── test/                Test setup and the mocked API (tests sit next to the code: *.test.jsx)
        └── styles/global.css    Mobile-first styles
```

### Software engineering principles applied
- **Layered architecture:** route → service → repository/provider. Each layer has a single responsibility.
- **Strategy and Factory patterns:** To add a new news API, write a provider that implements `fetchByCategory` and `search`.
- **Dependency injection:** `createApp({ userRepository, bookmarkRepository, historyRepository, newsService })` lets tests run with an in-memory store and a fake provider.
- **Caching:** Identical requests are served from memory for 10 minutes, and concurrent identical requests are collapsed into one API call. This protects the API quota.
- **Resilience:** If the primary news API fails (error, rate limit, timeout), the request is retried on the backup API, and the failed API is skipped for 5 minutes. If one category in the feed still fails, the others are shown and the user sees a notice.

## Security

- **Passwords** are hashed with bcrypt (cost 12). The hash is never returned in any response.
- **Password changes** require the current password and sign out every other device: each session carries the user's session version, which a password change increases.
- **Right to erasure:** Deleting the account (password required) removes the user record, every saved article and the reading history. Those are deleted first, so a failure never leaves data without an owner.
- **Reading history** keeps only what is needed (the article and when it was opened), only the last 100 entries per user, is visible only to its owner and can be cleared from the History tab.
- **Bookmarks** are private to their owner: every query is scoped to the signed-in user, the article is re-validated and cleaned on the server (only http/https links, HTML stripped, the id is derived from the URL on the server), and each user can save at most 200 articles.
- **Unique emails** are enforced by the storage layer too (a unique index in MongoDB), so two simultaneous sign-ups with the same email cannot both succeed.
- **Sessions:** The JWT is kept in an `httpOnly` + `SameSite=Strict` cookie (+ `Secure` in production). JavaScript cannot read it (XSS protection), and it is not sent on cross-site requests (CSRF protection).
- **Timing-attack mitigation:** A bcrypt comparison runs even when the user does not exist, and the error message is generic ("Invalid email or password").
- **Rate limiting:** 20 attempts per 15 minutes on sign-in/sign-up, 10 on password change and account deletion, 300 requests per 15 minutes on the rest of the API.
- **Input validation:** All bodies and query parameters go through zod schemas. JSON bodies are limited to 10 KB.
- **Security headers:** Helmet adds CSP, X-Frame-Options and more. CORS is only open to `CLIENT_URL`.
- **XSS:** Links from external APIs are only accepted if they are `http(s)` (`javascript:` links are dropped). HTML in text is stripped.
- **API keys:** `.env` is in `.gitignore`, and only `.env.example` is committed. Keys are never logged or shown in error messages. The NewsAPI key is sent in the `X-Api-Key` header instead of the URL.

## Responsive design

| Screen | Layout |
|---|---|
| < 640px (phone) | Single-column cards, fixed bottom navigation bar (with `safe-area-inset` support for the iOS notch), horizontally scrolling category chips, a "Save" bar stuck to the bottom of the screen |
| ≥ 640px | 2-column grid, 3-column interest cards |
| ≥ 768px (tablet) | The top menu replaces the bottom menu |
| ≥ 1024px (desktop) | 3-column grid; the first story in the feed is shown as a large "featured" card |

Other improvements:
- Touch targets of at least 44px.
- 16px input font size to prevent iOS auto-zoom on focus.
- Hover effects only run on mouse devices.
- `prefers-reduced-motion` and `prefers-color-scheme` support.
- Images are lazy-loaded.

## API endpoints

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Sign up (`name`, `email`, `password`) |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/logout` | Sign out |
| GET | `/api/auth/me` | Current user |
| GET | `/api/categories` | Category list (public) |
| GET | `/api/news/feed?page=1` | Personal feed 🔒 |
| GET | `/api/news?category=sports&page=1` | Category news 🔒 |
| GET | `/api/news?q=artificial intelligence` | Search news 🔒 |
| PUT | `/api/users/me/preferences` | Update interests (`categories: []`) 🔒 |
| PUT | `/api/users/me/password` | Change password (`currentPassword`, `newPassword`); signs out other devices 🔒 |
| DELETE | `/api/users/me` | Delete the account and all saved articles (`password`) 🔒 |
| GET | `/api/bookmarks` | Saved articles, newest first 🔒 |
| POST | `/api/bookmarks` | Save an article (`title`, `url`, optional `description`, `imageUrl`, `source`, `author`, `publishedAt`, `category`). 201 when new, 200 when already saved 🔒 |
| DELETE | `/api/bookmarks/:id` | Remove a saved article 🔒 |
| GET | `/api/history` | Recently opened articles, most recent first 🔒 |
| POST | `/api/history` | Mark an article as read (same fields as a bookmark) 🔒 |
| DELETE | `/api/history` | Clear the reading history 🔒 |
