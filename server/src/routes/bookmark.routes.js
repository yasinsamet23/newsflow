import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { bookmarkSchema, bookmarkParamsSchema } from '../validation/schemas.js';
import { BookmarkLimitError } from '../repositories/bookmarkRepository.js';
import { buildArticle } from '../utils/article.js';
import { AppError } from '../utils/AppError.js';

/** All routes run after requireAuth + loadUser, so req.user is the signed-in user. */
export function createBookmarkRouter({ bookmarkRepository }) {
  const router = Router();

  // GET /api/bookmarks -> the user's saved articles, newest first
  router.get('/', async (req, res) => {
    res.json({ bookmarks: await bookmarkRepository.list(req.user.id) });
  });

  // POST /api/bookmarks  { title, url, description, imageUrl, source, author, publishedAt, category }
  router.post('/', validate({ body: bookmarkSchema }), async (req, res) => {
    // The same clean-up as articles from the news APIs; the id is derived from the URL on the server.
    const article = buildArticle(req.valid.body);
    try {
      const { bookmark, created } = await bookmarkRepository.add(req.user.id, article);
      res.status(created ? 201 : 200).json({ bookmark });
    } catch (err) {
      if (err instanceof BookmarkLimitError) {
        throw new AppError(409, `${err.message} Remove some saved articles to save new ones.`);
      }
      throw err;
    }
  });

  // DELETE /api/bookmarks/:id -> idempotent: deleting a bookmark that is already gone also returns 204
  router.delete('/:id', validate({ params: bookmarkParamsSchema }), async (req, res) => {
    await bookmarkRepository.remove(req.user.id, req.valid.params.id);
    res.status(204).end();
  });

  return router;
}
