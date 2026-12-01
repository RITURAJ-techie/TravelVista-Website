import bcrypt from 'bcryptjs';
import request from 'supertest';
import { sql } from 'drizzle-orm';
import { createApp } from '../src/app.js';
import { db } from '../src/db/index.js';
import { destinations, offerings, tourPackages, users } from '../src/db/schema.js';

export const app = createApp();
let counter = 0;
const unique = () => `${Date.now()}-${++counter}-${Math.floor(Math.random() * 1e6)}`;

export async function registerCustomer(name = 'Test Customer') {
  const email = `cust-${unique()}@example.com`;
  const res = await request(app).post('/api/auth/register').send({ name, email, password: 'password123' });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.token as string, user: res.body.user as { id: number; role: string }, email };
}

export async function adminToken() {
  const email = `admin-${unique()}@example.com`;
  await db.insert(users).values({ name: 'Admin', email, passwordHash: await bcrypt.hash('adminpass123', 4), role: 'admin' });
  const res = await request(app).post('/api/auth/login').send({ email, password: 'adminpass123' });
  return res.body.token as string;
}

/** A tour package + one dated offering, created directly in the DB. */
export async function createTourOffering(opts: { capacity?: number; pricePaise?: number; startInDays?: number; days?: number } = {}) {
  const tag = unique();
  const [dest] = await db.insert(destinations).values({ name: `Dest ${tag}`, slug: `dest-${tag}`, state: 'Test', description: 'Test destination', imageUrl: 'https://example.com/x.jpg' }).returning();
  const [tour] = await db.insert(tourPackages).values({ destinationId: dest.id, title: `Tour ${tag}`, description: 'A test tour package', durationDays: opts.days ?? 3, imageUrl: 'https://example.com/t.jpg' }).returning();
  const startInDays = opts.startInDays ?? 10;
  const startAt = new Date(Date.now() + startInDays * 86_400_000);
  const endAt = new Date(startAt.getTime() + (opts.days ?? 3) * 86_400_000);
  const [offering] = await db
    .insert(offerings)
    .values({ type: 'tour', tourPackageId: tour.id, startAt, endAt, pricePaise: opts.pricePaise ?? 1_000_000, capacity: opts.capacity ?? 10 })
    .returning();
  return { dest, tour, offering };
}

export async function offeringRow(id: number) {
  const r = await db.execute<{ booked_count: number; capacity: number }>(sql`select booked_count, capacity from offerings where id = ${id}`);
  return r.rows[0];
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
