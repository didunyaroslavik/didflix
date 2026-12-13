-- TMDB uses separate ID spaces for movies and TV shows,
-- so a title is identified by (tmdbId, type), not tmdbId alone.

-- DropIndex
DROP INDEX "Movie_tmdbId_key";

-- CreateIndex
CREATE UNIQUE INDEX "Movie_tmdbId_type_key" ON "Movie"("tmdbId", "type");
