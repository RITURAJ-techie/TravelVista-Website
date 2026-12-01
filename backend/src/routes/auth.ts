import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { AppError } from '../lib/errors.js';
import { email } from '../lib/validation.js';
import { requireAuth, signToken } from '../middleware/auth.js';

export const authRouter = Router();

const publicUser = { id: users.id, name: users.name, email: users.email, phone: users.phone, role: users.role, createdAt: users.createdAt };

const RegisterSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email,
    phone: z.string().trim().regex(/^[0-9+\- ]{7,20}$/, 'Enter a valid phone number').optional().or(z.literal('')),
    password: z.string().min(8, 'Password must be at least 8 characters').max(100),
  })
  .strict(); // any extra field such as "role" is rejected: public registration always creates a customer

authRouter.post('/register', async (req, res) => {
  const body = RegisterSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(body.password, 10);
  const existing = await db.select({ id: users.id }).from(users).where(eq(sql`lower(${users.email})`, body.email));
  if (existing.length) throw new AppError(409, 'An account with this email already exists', 'EMAIL_TAKEN');
  const [user] = await db
    .insert(users)
    .values({ name: body.name, email: body.email, phone: body.phone || null, passwordHash, role: 'customer' })
    .returning(publicUser);
  res.status(201).json({ token: signToken(user), user });
});

const LoginSchema = z.object({ email, password: z.string().min(1, 'Password is required') });

authRouter.post('/login', async (req, res) => {
  const body = LoginSchema.parse(req.body);
  const [user] = await db.select().from(users).where(eq(sql`lower(${users.email})`, body.email));
  // Same message for unknown email and wrong password, so attackers can't probe which emails exist
  if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
    throw new AppError(401, 'Incorrect email or password', 'BAD_CREDENTIALS');
  }
  const { passwordHash: _omit, ...safe } = user;
  res.json({ token: signToken(user), user: safe });
});

/** JWTs are stateless: logging out means the browser discards its token. */
authRouter.post('/logout', (_req, res) => {
  res.status(204).end();
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const [user] = await db.select(publicUser).from(users).where(eq(users.id, req.user!.id));
  res.json({ user });
});

const ProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    phone: z.string().trim().regex(/^[0-9+\- ]{7,20}$/, 'Enter a valid phone number').or(z.literal('')).optional(),
    currentPassword: z.string().optional(),
    newPassword: z.string().min(8, 'New password must be at least 8 characters').max(100).optional(),
  })
  .strict();

authRouter.patch('/me', requireAuth, async (req, res) => {
  const body = ProfileSchema.parse(req.body);
  const changes: Partial<typeof users.$inferInsert> = {};
  if (body.name !== undefined) changes.name = body.name;
  if (body.phone !== undefined) changes.phone = body.phone || null;
  if (body.newPassword) {
    const [row] = await db.select().from(users).where(eq(users.id, req.user!.id));
    if (!body.currentPassword || !(await bcrypt.compare(body.currentPassword, row.passwordHash))) {
      throw new AppError(400, 'Current password is incorrect', 'BAD_CREDENTIALS');
    }
    changes.passwordHash = await bcrypt.hash(body.newPassword, 10);
  }
  if (Object.keys(changes).length === 0) throw new AppError(400, 'Nothing to update', 'NO_CHANGE');
  const [user] = await db.update(users).set(changes).where(eq(users.id, req.user!.id)).returning(publicUser);
  res.json({ user });
});
