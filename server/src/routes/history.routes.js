import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { articleSchema } from '../validation/schemas.js';
import { buildArticle } from '../utils/article.js';

/** All routes run after requireAuth + loadUser, so req.user is the signed-in user. */
export function createHistoryRouter({ historyRepository }) {
  const router = Router();

  // GET /api/history -> recently opened articles, most recent first
  router.get('/', async (req, res) => {
    res.json({ history: await historyRepository.list(req.user.id) });
  });

  // POST /api/history  { title, url, ... } -> marks the article as read
  router.post('/', validate({ body: articleSchema }), async (req, res) => {
    const entry = await historyRepository.add(req.user.id, buildArticle(req.valid.body));
    res.status(201).json({ entry });
  });

  // DELETE /api/history -> clears the whole reading history
  router.delete('/', async (req, res) => {
    await historyRepository.clear(req.user.id);
    res.status(204).end();
  });

  return router;
}
