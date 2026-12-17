import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { preferencesSchema } from '../validation/schemas.js';
import { toPublicUser } from '../repositories/userRepository.js';

export function createUserRouter({ userRepository }) {
  const router = Router();

  // PUT /api/users/me/preferences  { categories: ["technology", "sports"] }
  router.put('/me/preferences', validate({ body: preferencesSchema }), async (req, res) => {
    const user = await userRepository.updateCategories(req.user.id, req.valid.body.categories);
    res.json({ user: toPublicUser(user) });
  });

  return router;
}
