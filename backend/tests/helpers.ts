import bcrypt from 'bcryptjs';
import request from 'supertest';
import { sql } from 'drizzle-orm';
import { createApp } from '../src/app.js';
import { ensureFareClasses } from '../src/services/fareClassService.js';
import { db } from '../src/db/index.js';
import { destinations, offerings, tourPackages, transportRoutes, users, type TransportMode } from '../src/db/schema.js';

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
  await db.transaction((tx) => ensureFareClasses(tx, offering.id, 'tour', [{ code: 'STANDARD', pricePaise: opts.pricePaise ?? 1_000_000, capacity: opts.capacity ?? 10 }]));
  return { dest, tour, offering };
}

/** A bus/train/flight route + one dated departure, created directly in the DB. */
export async function createRouteOffering(
  mode: TransportMode,
  opts: { capacity?: number; pricePaise?: number; from?: string; classes?: { code: string; pricePaise: number; capacity: number }[] } = {},
) {
  const tag = unique();
  const [dest] = await db.insert(destinations).values({ name: `Dest ${tag}`, slug: `dest-${tag}`, state: 'Test', description: 'Test destination', imageUrl: 'https://example.com/x.jpg' }).returning();
  const [route] = await db
    .insert(transportRoutes)
    .values({ mode, destinationId: dest.id, operator: 'Test Operator', serviceNumber: `T${tag}`.slice(0, 20), serviceClass: 'AC', departureCity: opts.from ?? 'Testpur', arrivalCity: `Dest ${tag}`, durationMinutes: 300 })
    .returning();
  const startAt = new Date(Date.now() + 7 * 86_400_000);
  const [offering] = await db
    .insert(offerings)
    .values({ type: mode, routeId: route.id, startAt, endAt: new Date(startAt.getTime() + 300 * 60_000), pricePaise: opts.pricePaise ?? 100_000, capacity: opts.capacity ?? 40 })
    .returning();
  const defaultCode = { flight: 'ECONOMY', bus: 'AC_SEATER', train: '3A' }[mode];
  const classes = opts.classes ?? [{ code: defaultCode, pricePaise: opts.pricePaise ?? 100_000, capacity: opts.capacity ?? 40 }];
  await db.transaction((tx) => ensureFareClasses(tx, offering.id, mode, classes));
  return { dest, route, offering };
}

export async function classRow(offeringId: number, code: string) {
  const r = await db.execute<{ id: number; booked_count: number; capacity: number }>(
    sql`select id, booked_count, capacity from fare_classes where offering_id = ${offeringId} and code = ${code}`,
  );
  return r.rows[0];
}

export async function offeringRow(id: number) {
  const r = await db.execute<{ booked_count: number; capacity: number }>(sql`select booked_count, capacity from offerings where id = ${id}`);
  return r.rows[0];
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
