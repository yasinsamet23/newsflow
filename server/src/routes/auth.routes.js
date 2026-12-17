import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { config } from '../config/env.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, loadUser, setSessionCookie, clearSessionCookie } from '../middleware/auth.js';
import { registerSchema, loginSchema } from '../validation/schemas.js';
import { toPublicUser } from '../repositories/userRepository.js';

export function createAuthRouter({ authService, userRepository }) {
  const router = Router();

  // Limits brute-force password attempts.
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => config.env === 'test',
    message: { error: { message: 'Too many attempts. Please try again in 15 minutes.' } },
  });

  router.post('/register', authLimiter, validate({ body: registerSchema }), async (req, res) => {
    const { user, token } = await authService.register(req.valid.body);
    setSessionCookie(res, token);
    res.status(201).json({ user: toPublicUser(user) });
  });

  router.post('/login', authLimiter, validate({ body: loginSchema }), async (req, res) => {
    const { user, token } = await authService.login(req.valid.body);
    setSessionCookie(res, token);
    res.json({ user: toPublicUser(user) });
  });

  router.post('/logout', (_req, res) => {
    clearSessionCookie(res);
    res.status(204).end();
  });

  router.get('/me', requireAuth, loadUser(userRepository), (req, res) => {
    res.json({ user: toPublicUser(req.user) });
  });

  return router;
}
