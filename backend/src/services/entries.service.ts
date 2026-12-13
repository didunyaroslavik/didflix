import { prisma } from '../lib/prisma';
import { Status, MediaType } from '@prisma/client';
import { UserError } from '../lib/errors';
import { tmdbService } from './tmdb.service';

interface MovieData {
  tmdbId: number;
  title: string;
  type: 'MOVIE' | 'TV_SHOW';
  posterUrl?: string;
  backdropUrl?: string;
  overview?: string;
  releaseYear?: number;
  runtime?: number;
  director?: string;
  tmdbRating?: number;
  genres?: string[];
}

interface CreateEntryInput {
  userId: string;
  movieData: MovieData;
  rating?: number | null;
  review?: string | null;
  status: Status;
  watchedDate?: string;
}

interface UpdateEntryInput {
  rating?: number | null;
  review?: string | null;
  status?: Status;
  watchedDate?: string | null;
  rewatchCount?: number;
}

const STATUSES = Object.values(Status) as string[];
const MAX_REVIEW_LENGTH = 5000;

const movieInclude = {
  movie: {
    include: {
      genres: { include: { genre: true } },
    },
  },
} as const;

// --- validation helpers: throw a UserError the user can read ---

function validateStatus(status: unknown): Status {
  if (typeof status !== 'string' || !STATUSES.includes(status)) {
    throw new UserError('Invalid status');
  }
  return status as Status;
}

/** undefined = "not sent, keep as is", null/'' = "clear it" */
function validateRating(rating: unknown): number | null | undefined {
  if (rating === undefined) return undefined;
  if (rating === null || rating === '') return null;
  const r = Number(rating);
  if (!Number.isFinite(r) || r < 1 || r > 10) {
    throw new UserError('Rating must be between 1 and 10');
  }
  return Math.round(r * 10) / 10;
}

function validateReview(review: unknown): string | null | undefined {
  if (review === undefined) return undefined;
  if (review === null) return null;
  const text = String(review).trim();
  if (text.length > MAX_REVIEW_LENGTH) {
    throw new UserError(`Review is too long (max ${MAX_REVIEW_LENGTH} characters)`);
  }
  return text || null;
}

function validateDate(date: unknown): Date | null | undefined {
  if (date === undefined) return undefined;
  if (date === null || date === '') return null;
  const d = new Date(String(date));
  if (isNaN(d.getTime())) throw new UserError('Invalid date');
  return d;
}

export class EntriesService {
  async getEntries(
    userId: string,
    filters?: { type?: string; status?: string },
    sort?: string
  ) {
    const where: any = { userId };

    if (filters?.type && (filters.type === 'MOVIE' || filters.type === 'TV_SHOW')) {
      where.movie = { type: filters.type };
    }

    if (filters?.status && STATUSES.includes(filters.status)) {
      where.status = filters.status;
    }

    let orderBy: any;
    if (sort === 'rating') orderBy = [{ rating: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }];
    else if (sort === 'rating_asc') orderBy = [{ rating: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }];
    else if (sort === 'title') orderBy = { movie: { title: 'asc' } };
    else if (sort === 'oldest') orderBy = { createdAt: 'asc' };
    else if (sort === 'type') orderBy = [{ movie: { type: 'asc' } }, { createdAt: 'desc' }];
    else orderBy = { createdAt: 'desc' }; // newest first (default)

    return prisma.entry.findMany({ where, orderBy, include: movieInclude });
  }

  async getEntry(userId: string, entryId: string) {
    const entry = await prisma.entry.findFirst({
      where: { id: entryId, userId },
      include: movieInclude,
    });

    if (!entry) {
      throw new UserError('Entry not found', 404);
    }

    return entry;
  }

  /**
   * Find or create the Movie row. Full details (genres, director, runtime)
   * come from TMDB on the server; what the browser sent is only a fallback
   * if TMDB is unreachable.
   */
  private async findOrCreateMovie(movieData: MovieData) {
    const tmdbId = Number(movieData?.tmdbId);
    const type = movieData?.type;
    if (!Number.isInteger(tmdbId) || (type !== 'MOVIE' && type !== 'TV_SHOW')) {
      throw new UserError('Invalid title data');
    }

    // TMDB movie #123 and TV show #123 are different titles, so look up by both
    const existing = await prisma.movie.findUnique({
      where: { tmdbId_type: { tmdbId, type: type as MediaType } },
      include: { genres: true },
    });

    // Already have full details — nothing to fetch
    if (existing && existing.genres.length > 0) return existing;

    let details: Awaited<ReturnType<typeof tmdbService.getDetails>> | null = null;
    try {
      details = await tmdbService.getDetails(tmdbId, type === 'MOVIE' ? 'movie' : 'tv');
    } catch (error) {
      console.error('TMDB details failed, using data from the client', error);
    }

    const data = {
      title: details?.title ?? String(movieData.title ?? '').slice(0, 300),
      posterUrl: details?.posterUrl ?? movieData.posterUrl ?? null,
      backdropUrl: details?.backdropUrl ?? movieData.backdropUrl ?? null,
      overview: details?.overview ?? movieData.overview ?? null,
      releaseYear: details?.releaseYear ?? movieData.releaseYear ?? null,
      runtime: details?.runtime ?? null,
      director: details?.director ?? null,
      tmdbRating: details?.tmdbRating ?? movieData.tmdbRating ?? null,
    };

    if (!data.title) throw new UserError('Invalid title data');

    const movie = await prisma.movie.upsert({
      where: { tmdbId_type: { tmdbId, type: type as MediaType } },
      // Fill in details for titles that were saved before genres were fetched
      update: details ? data : {},
      create: { tmdbId, type: type as MediaType, ...data },
    });

    for (const genreName of details?.genres ?? []) {
      const genre = await prisma.genre.upsert({
        where: { name: genreName },
        update: {},
        create: { name: genreName },
      });

      await prisma.movieGenre.upsert({
        where: { movieId_genreId: { movieId: movie.id, genreId: genre.id } },
        update: {},
        create: { movieId: movie.id, genreId: genre.id },
      });
    }

    return movie;
  }

  async createEntry(input: CreateEntryInput) {
    const { userId, movieData } = input;
    const status = validateStatus(input.status);
    const rating = validateRating(input.rating);
    const review = validateReview(input.review);
    const watchedDate = validateDate(input.watchedDate);

    const movie = await this.findOrCreateMovie(movieData);

    const existingEntry = await prisma.entry.findUnique({
      where: { userId_movieId: { userId, movieId: movie.id } },
    });

    if (existingEntry) {
      throw new UserError('This title is already in your collection', 409);
    }

    return prisma.entry.create({
      data: {
        userId,
        movieId: movie.id,
        rating: rating ?? null,
        review: review ?? null,
        status,
        watchedDate: watchedDate ?? null,
      },
      include: movieInclude,
    });
  }

  async updateEntry(userId: string, entryId: string, input: UpdateEntryInput) {
    const existing = await prisma.entry.findFirst({
      where: { id: entryId, userId },
    });

    if (!existing) {
      throw new UserError('Entry not found', 404);
    }

    const rating = validateRating(input.rating);
    const review = validateReview(input.review);
    const watchedDate = validateDate(input.watchedDate);
    const status = input.status !== undefined ? validateStatus(input.status) : undefined;

    let rewatchCount: number | undefined;
    if (input.rewatchCount !== undefined) {
      rewatchCount = Number(input.rewatchCount);
      if (!Number.isInteger(rewatchCount) || rewatchCount < 0 || rewatchCount > 1000) {
        throw new UserError('Invalid rewatch count');
      }
    }

    return prisma.entry.update({
      where: { id: entryId },
      data: {
        ...(rating !== undefined && { rating }),
        ...(review !== undefined && { review }),
        ...(status !== undefined && { status }),
        ...(rewatchCount !== undefined && { rewatchCount }),
        ...(watchedDate !== undefined && { watchedDate }),
      },
      include: movieInclude,
    });
  }

  async deleteEntry(userId: string, entryId: string) {
    const result = await prisma.entry.deleteMany({
      where: { id: entryId, userId },
    });

    if (result.count === 0) {
      throw new UserError('Entry not found', 404);
    }

    return { message: 'Entry removed from collection' };
  }

  async getStats(userId: string) {
    const entries = await prisma.entry.findMany({
      where: { userId },
      include: { movie: true },
    });

    const watched = entries.filter(e => e.status === 'WATCHED');
    const movies = watched.filter(e => e.movie.type === 'MOVIE');
    const tvShows = watched.filter(e => e.movie.type === 'TV_SHOW');

    const ratings = watched
      .filter(e => e.rating !== null)
      .map(e => e.rating as number);

    const averageRating =
      ratings.length > 0
        ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
        : null;

    return {
      totalWatched: watched.length,
      moviesWatched: movies.length,
      tvShowsWatched: tvShows.length,
      averageRating,
      planToWatch: entries.filter(e => e.status === 'PLAN_TO_WATCH').length,
      watching: entries.filter(e => e.status === 'WATCHING').length,
      dropped: entries.filter(e => e.status === 'DROPPED').length,
    };
  }
}

export const entriesService = new EntriesService();
