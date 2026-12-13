import { Request, Response } from 'express';
import { entriesService } from '../services/entries.service';
import { sendError } from '../lib/errors';

export class EntriesController {
  async getEntries(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { type, status, sort } = req.query as Record<string, string>;

      const entries = await entriesService.getEntries(userId, { type, status }, sort);
      res.json({ entries });
    } catch (error) {
      sendError(res, error);
    }
  }

  async getEntry(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const id = req.params.id as string;

      const entry = await entriesService.getEntry(userId, id);
      res.json({ entry });
    } catch (error) {
      sendError(res, error);
    }
  }

  async createEntry(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { movieData, rating, review, status, watchedDate } = req.body ?? {};

      if (!movieData || !status) {
        res.status(400).json({ error: 'movieData and status are required' });
        return;
      }

      const entry = await entriesService.createEntry({
        userId,
        movieData,
        rating,
        review,
        status,
        watchedDate,
      });

      res.status(201).json({ entry });
    } catch (error) {
      sendError(res, error);
    }
  }

  async updateEntry(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const id = req.params.id as string;
      const { rating, review, status, watchedDate, rewatchCount } = req.body ?? {};

      const entry = await entriesService.updateEntry(userId, id, {
        rating,
        review,
        status,
        watchedDate,
        rewatchCount,
      });
      res.json({ entry });
    } catch (error) {
      sendError(res, error);
    }
  }

  async deleteEntry(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const id = req.params.id as string;

      const result = await entriesService.deleteEntry(userId, id);
      res.json(result);
    } catch (error) {
      sendError(res, error);
    }
  }

  async getStats(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const stats = await entriesService.getStats(userId);
      res.json({ stats });
    } catch (error) {
      sendError(res, error);
    }
  }
}

export const entriesController = new EntriesController();
