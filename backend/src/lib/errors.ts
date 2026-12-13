import { Response } from 'express';

/**
 * An error whose message is safe to show to the user.
 * Anything else (Prisma, network, bugs) is logged and hidden behind a generic message.
 */
export class UserError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
    this.name = 'UserError';
  }
}

export function sendError(res: Response, error: unknown) {
  if (error instanceof UserError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  console.error(error);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
}
