// Must be first: loads .env before any other module reads process.env
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/auth.routes';
import entriesRoutes from './routes/entries.routes';
import tmdbRoutes from './routes/tmdb.routes';
import publicRoutes from './routes/public.routes';
import { prisma } from './lib/prisma';


const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: [
    'http://localhost:5173',
    process.env.FRONTEND_URL as string,
  ].filter(Boolean),
  credentials: true,
}));

app.use(express.json());
app.use(cookieParser());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/entries', entriesRoutes);
app.use('/api/tmdb', tmdbRoutes);
app.use('/api/public', publicRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'DidFlix API is running' });
});

// Database health check: runs a real query, so pinging it keeps Supabase
// from pausing the project for inactivity (see .github/workflows/keep-alive.yml)
app.get('/health/db', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'up' });
  } catch (error) {
    console.error('Database health check failed', error);
    res.status(503).json({ status: 'error', database: 'down' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});