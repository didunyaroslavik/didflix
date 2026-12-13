import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';

function readToken(req: Request): string | null {
  // Try cookie first, then Authorization header (for Safari)
  const cookieToken = req.cookies?.token;
  if (cookieToken) return cookieToken;

  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) return authHeader.substring(7);

  return null;
}

/** Returns the logged-in user's id, or null for guests. Never fails the request. */
export function getOptionalUserId(req: Request): string | null {
  const token = readToken(req);
  if (!token) return null;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET as string) as { userId: string };
    return payload.userId;
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const token = readToken(req);

  if (!token) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  let payload: { userId: string };
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET as string) as { userId: string };
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        shareToken: true,
      },
    });

    if (!user) {
      res.status(401).json({ error: 'User not found' });
      return;
    }

    (req as any).user = user;
    next();
  } catch (error) {
    // A database problem is not "invalid token" — don't log the user out for it
    console.error(error);
    res.status(503).json({ error: 'Service temporarily unavailable' });
  }
}
