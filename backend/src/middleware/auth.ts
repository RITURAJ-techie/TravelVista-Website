import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { env } from '../env.js';
import { AppError } from '../lib/errors.js';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'customer' | 'admin';
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const TOKEN_TTL = '7d';

export function signToken(user: { id: number; role: string }): string {
  return jwt.sign({ sub: String(user.id), role: user.role }, env.JWT_SECRET, { expiresIn: TOKEN_TTL });
}

async function userFromHeader(header: string | undefined): Promise<AuthUser | undefined> {
  if (!header?.startsWith('Bearer ')) return undefined;
  let payload: jwt.JwtPayload | string;
  try {
    payload = jwt.verify(header.slice(7), env.JWT_SECRET);
  } catch {
    throw new AppError(401, 'Your session has expired. Please log in again.', 'INVALID_TOKEN');
  }
  const id = Number(typeof payload === 'string' ? NaN : payload.sub);
  if (!Number.isInteger(id)) throw new AppError(401, 'Invalid login token', 'INVALID_TOKEN');
  // Always re-read the user so a role change or deletion takes effect immediately
  const [user] = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users)
    .where(eq(users.id, id));
  if (!user) throw new AppError(401, 'Account no longer exists', 'INVALID_TOKEN');
  return user;
}

/** Attaches req.user when a valid token is present, but does not require one. */
export const optionalAuth: RequestHandler = async (req, _res, next) => {
  try {
    req.user = await userFromHeader(req.headers.authorization);
  } catch {
    req.user = undefined;
  }
  next();
};

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const user = await userFromHeader(req.headers.authorization);
  if (!user) throw new AppError(401, 'Please log in to continue', 'UNAUTHENTICATED');
  req.user = user;
  next();
};

export const requireCustomer: RequestHandler = (req, _res, next) => {
  if (req.user?.role !== 'customer') throw new AppError(403, 'Only customer accounts can do this', 'FORBIDDEN');
  next();
};

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (req.user?.role !== 'admin') throw new AppError(403, 'Admin access required', 'FORBIDDEN');
  next();
};
