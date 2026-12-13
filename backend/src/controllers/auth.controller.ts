import { Request, Response, CookieOptions } from 'express';
import { authService } from '../services/auth.service';
import { sendError } from '../lib/errors';

const isProd = process.env.NODE_ENV === 'production';

// The cookie must be cleared with the same options it was set with,
// otherwise the browser ignores the logout and keeps the old cookie.
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? 'none' : 'strict',
  path: '/',
};

const MAX_AGE = 7 * 24 * 60 * 60 * 1000;

export class AuthController {
  async register(req: Request, res: Response) {
    try {
      const { email, username, password, displayName } = req.body ?? {};

      if (!email || !username || !password) {
        res.status(400).json({ error: 'Email, username and password are required' });
        return;
      }

      const { user, token } = await authService.register({
        email: String(email),
        username: String(username),
        password: String(password),
        displayName: displayName ? String(displayName) : undefined,
      });

      res.cookie('token', token, { ...cookieOptions, maxAge: MAX_AGE });
      res.status(201).json({ message: 'Account created successfully', user, token });
    } catch (error) {
      sendError(res, error);
    }
  }

  async login(req: Request, res: Response) {
    try {
      const { email, password } = req.body ?? {};

      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required' });
        return;
      }

      const { user, token } = await authService.login({
        email: String(email),
        password: String(password),
      });

      res.cookie('token', token, { ...cookieOptions, maxAge: MAX_AGE });
      // Also send token in body for Safari fallback
      res.json({ message: 'Logged in successfully', user, token });
    } catch (error) {
      sendError(res, error);
    }
  }

  async logout(req: Request, res: Response) {
    res.clearCookie('token', cookieOptions);
    res.json({ message: 'Logged out successfully' });
  }

  async me(req: Request, res: Response) {
    // req.user is set by the auth middleware
    res.json({ user: (req as any).user });
  }
}

export const authController = new AuthController();
