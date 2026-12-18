import { config } from '../config/env.js';
import { verifySession } from '../services/authService.js';
import { AppError } from '../utils/AppError.js';

const { cookieName, sessionTtlSeconds } = config.auth;

/**
 * The session token lives in an httpOnly cookie: JavaScript cannot read it (XSS protection),
 * SameSite=Strict keeps it off cross-site requests (CSRF protection),
 * and in production it is only sent over HTTPS.
 */
export const sessionCookieOptions = {
  httpOnly: true,
  secure: config.isProduction,
  sameSite: 'strict',
  path: '/',
};

export function setSessionCookie(res, token) {
  res.cookie(cookieName, token, { ...sessionCookieOptions, maxAge: sessionTtlSeconds * 1000 });
}

export function clearSessionCookie(res) {
  res.clearCookie(cookieName, sessionCookieOptions);
}

export function requireAuth(req, _res, next) {
  const token = req.cookies?.[cookieName];
  if (!token) return next(new AppError(401, 'You need to sign in to do that.'));
  try {
    const payload = verifySession(token);
    req.userId = payload.sub;
    req.tokenVersion = payload.ver ?? 0;
    next();
  } catch {
    next(new AppError(401, 'Your session has expired. Please sign in again.'));
  }
}

/**
 * Runs after requireAuth; loads the user. The session is rejected if the user was deleted
 * or the password was changed after the session was created (tokenVersion moved on).
 */
export const loadUser = (userRepository) => async (req, res, next) => {
  const user = await userRepository.findById(req.userId);
  if (!user || (user.tokenVersion ?? 0) !== req.tokenVersion) {
    clearSessionCookie(res);
    return next(new AppError(401, 'Invalid session. Please sign in again.'));
  }
  req.user = user;
  next();
};
