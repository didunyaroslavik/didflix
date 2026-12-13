import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { UserError } from '../lib/errors';

interface RegisterInput {
  email: string;
  username: string;
  password: string;
  displayName?: string;
}

interface LoginInput {
  email: string;
  password: string;
}

function signToken(user: { id: string; email: string }) {
  return jwt.sign(
    { userId: user.id, email: user.email },
    process.env.JWT_SECRET as string,
    { expiresIn: '7d' }
  );
}

export class AuthService {
  async register(input: RegisterInput) {
    const email = input.email.trim().toLowerCase();
    const username = input.username.trim();
    const displayName = input.displayName?.trim() || username;

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      throw new UserError('Please enter a valid email');
    }
    if (!/^[a-zA-Z0-9_.]{3,30}$/.test(username)) {
      throw new UserError('Username must be 3–30 characters: letters, numbers, _ or .');
    }
    if (input.password.length < 8) {
      throw new UserError('Password must be at least 8 characters');
    }

    // Case-insensitive checks so "Bob@mail.com" and "bob@mail.com" can't both exist
    const existingUser = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
    });
    if (existingUser) {
      throw new UserError('Email already in use');
    }

    const existingUsername = await prisma.user.findFirst({
      where: { username: { equals: username, mode: 'insensitive' } },
    });
    if (existingUsername) {
      throw new UserError('Username already taken');
    }

    // Hash the password - the 12 is the "cost factor"
    const passwordHash = await bcrypt.hash(input.password, 12);

    const user = await prisma.user.create({
      data: { email, username, passwordHash, displayName },
    });

    // Never return the password hash
    const { passwordHash: _, ...safeUser } = user;
    return { user: safeUser, token: signToken(user) };
  }

  async login(input: LoginInput) {
    // Case-insensitive so older accounts registered with capitals still work
    const user = await prisma.user.findFirst({
      where: { email: { equals: input.email.trim(), mode: 'insensitive' } },
    });

    // Same error whether email or password is wrong, so attackers can't tell which
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw new UserError('Invalid email or password', 401);
    }

    const { passwordHash: _, ...safeUser } = user;
    return { user: safeUser, token: signToken(user) };
  }
}

export const authService = new AuthService();
