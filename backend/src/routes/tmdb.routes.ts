import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { tmdbService } from '../services/tmdb.service';
import { sendError } from '../lib/errors';

const router = Router();

router.use(requireAuth);

router.get('/search', async (req, res) => {
  try {
    const query = req.query.q as string;
    if (!query || query.trim().length < 2) {
      res.status(400).json({ error: 'Query must be at least 2 characters' });
      return;
    }
    const results = await tmdbService.search(query);
    res.json({ results });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/details/:type/:id', async (req, res) => {
  try {
    const { type, id } = req.params;
    if (type !== 'movie' && type !== 'tv') {
      res.status(400).json({ error: 'Type must be movie or tv' });
      return;
    }
    const tmdbId = parseInt(id as string);
    if (!Number.isInteger(tmdbId)) {
      res.status(400).json({ error: 'Invalid id' });
      return;
    }
    const details = await tmdbService.getDetails(tmdbId, type);
    res.json({ details });
  } catch (error) {
    sendError(res, error);
  }
});

export default router;