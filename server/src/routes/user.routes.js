import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { config } from '../config/env.js';
import { validate } from '../middleware/validate.js';
import { setSessionCookie, clearSessionCookie } from '../middleware/auth.js';
import { preferencesSchema, changePasswordSchema, deleteAccountSchema } from '../validation/schemas.js';
import { toPublicUser } from '../repositories/userRepository.js';

/** All routes run after requireAuth + loadUser, so req.user is the signed-in user. */
export function createUserRouter({ userRepository, authService }) {
  const router = Router();

  // Both actions check the current password, so they are limited like sign-in.
  const passwordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => config.env === 'test',
    message: { error: { message: 'Too many attempts. Please try again in 15 minutes.' } },
  });

  // PUT /api/users/me/preferences  { categories: ["technology", "sports"] }
  router.put('/me/preferences', validate({ body: preferencesSchema }), async (req, res) => {
    const user = await userRepository.updateCategories(req.user.id, req.valid.body.categories);
    res.json({ user: toPublicUser(user) });
  });

  // PUT /api/users/me/password  { currentPassword, newPassword }
  // This device gets a new session cookie; sessions on other devices stop working.
  router.put('/me/password', passwordLimiter, validate({ body: changePasswordSchema }), async (req, res) => {
    const { user, token } = await authService.changePassword(req.user, req.valid.body);
    setSessionCookie(res, token);
    res.json({ user: toPublicUser(user) });
  });

  // DELETE /api/users/me  { password } -> deletes the account and all of its saved articles
  router.delete('/me', passwordLimiter, validate({ body: deleteAccountSchema }), async (req, res) => {
    await authService.deleteAccount(req.user, req.valid.body);
    clearSessionCookie(res);
    res.status(204).end();
  });

  return router;
}
