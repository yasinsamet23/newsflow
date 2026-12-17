import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { newsQuerySchema, feedQuerySchema } from '../validation/schemas.js';

export function createNewsRouter({ newsService }) {
  const router = Router();

  // GET /api/news/feed?page=1 -> personal feed based on the user's interests
  router.get('/feed', validate({ query: feedQuerySchema }), async (req, res) => {
    const result = await newsService.getFeed(req.user.categories, { page: req.valid.query.page });
    res.json(result);
  });

  // GET /api/news?category=technology&q=ai&page=1 -> category listing or search
  router.get('/', validate({ query: newsQuerySchema }), async (req, res) => {
    const { category, q, page } = req.valid.query;
    const result = category
      ? await newsService.getByCategory(category, { page, q })
      : await newsService.search(q, { page });
    res.json(result);
  });

  return router;
}
