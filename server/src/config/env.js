import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER_ROOT = path.resolve(__dirname, '../..');

const env = process.env.NODE_ENV || 'development';
const isProduction = env === 'production';

/**
 * The JWT signing secret is never hard-coded; it is read from the .env file.
 * It is mandatory in production. In development a random secret is generated
 * on every start if missing (sessions are then lost when the server restarts).
 */
let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 32) {
  if (isProduction) {
    throw new Error('JWT_SECRET must be set and at least 32 characters long.');
  }
  if (env !== 'test') {
    console.warn('[config] JWT_SECRET is missing or too short; using a temporary random secret.');
  }
  jwtSecret = crypto.randomBytes(48).toString('hex');
}

const dataFile = process.env.DATA_FILE || 'data/db.json';

export const config = Object.freeze({
  env,
  isProduction,
  port: Number(process.env.PORT) || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  auth: Object.freeze({
    jwtSecret,
    sessionTtlSeconds: (Number(process.env.SESSION_TTL_HOURS) || 24 * 7) * 3600,
    cookieName: 'nf_session',
    bcryptRounds: env === 'test' ? 4 : 12,
  }),
  news: Object.freeze({
    provider: (process.env.NEWS_PROVIDER || 'newsapi').toLowerCase(),
    newsApiKey: process.env.NEWSAPI_KEY || '',
    guardianApiKey: process.env.GUARDIAN_API_KEY || '',
    country: process.env.NEWS_COUNTRY || 'us',
    language: process.env.NEWS_LANGUAGE || 'en',
    cacheTtlSeconds: Number(process.env.NEWS_CACHE_TTL_SECONDS) || 600,
  }),
  // When set, users are stored in MongoDB; otherwise in the JSON file below.
  mongodbUri: process.env.MONGODB_URI || '',
  mongodbDb: process.env.MONGODB_DB || 'newsflow',
  dataFile: dataFile === ':memory:' ? dataFile : path.resolve(SERVER_ROOT, dataFile),
});
