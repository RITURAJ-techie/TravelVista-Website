/** Admin-only management API. Every route requires an admin JWT. */
import { Router } from 'express';
import { and, asc, count, desc, eq, gte, ilike, lte, or, sql, type SQL } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db, type Tx } from '../db/index.js';
import { bookings, destinations, enquiries, fareClasses, offerings, payments, tourPackages, TRANSPORT_MODES, transportRoutes, users } from '../db/schema.js';
import { FARE_CLASS_CATALOG, fareClassDef, type Mode } from '../lib/fareClasses.js';
import { ensureFareClasses, syncOfferingTotals } from '../services/fareClassService.js';
import { AppError } from '../lib/errors.js';
import { dateOnly, email, idParam, istEndOfDay, istStartOfDay, patchSchema } from '../lib/validation.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { bookingsWithDetails, cancelBooking, phaseSql, setTripPhase } from '../services/bookingService.js';
import { findOfferingById, findOfferings, offeringDestinationId } from '../services/offeringQuery.js';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireAdmin);

// ---------------------------------------------------------------- dashboard
adminRouter.get('/stats', async (_req, res) => {
  const statusCounts = await db.select({ status: bookings.status, n: count() }).from(bookings).groupBy(bookings.status);
  const byStatus = (s: string) => statusCounts.find((c) => c.status === s)?.n ?? 0;
  const [money] = await db
    .select({
      charges: sql<number>`coalesce(sum(${payments.amountPaise}) filter (where ${payments.type} = 'charge'), 0)::int`,
      refunds: sql<number>`coalesce(sum(${payments.amountPaise}) filter (where ${payments.type} = 'refund'), 0)::int`,
    })
    .from(payments)
    .where(eq(payments.status, 'success'));
  const [{ customers }] = await db.select({ customers: count() }).from(users).where(eq(users.role, 'customer'));
  const [{ activeOfferings }] = await db
    .select({ activeOfferings: count() })
    .from(offerings)
    .where(and(eq(offerings.isActive, true), sql`${offerings.startAt} > now()`));
  const [{ newEnquiries }] = await db.select({ newEnquiries: count() }).from(enquiries).where(eq(enquiries.status, 'new'));
  const [phases] = await db
    .select({
      upcoming: sql<number>`count(*) filter (where ${phaseSql.upcoming})::int`,
      inProgress: sql<number>`count(*) filter (where ${phaseSql.in_progress})::int`,
      completed: sql<number>`count(*) filter (where ${phaseSql.completed})::int`,
    })
    .from(bookings)
    .innerJoin(sql`offerings o`, sql`o.id = ${bookings.offeringId}`)
    .where(eq(bookings.status, 'confirmed'));
  res.json({
    bookings: {
      total: byStatus('confirmed') + byStatus('cancelled') + byStatus('payment_failed'),
      confirmed: byStatus('confirmed'),
      cancelled: byStatus('cancelled'),
      paymentFailed: byStatus('payment_failed'),
      upcoming: phases.upcoming,
      inProgress: phases.inProgress,
      completed: phases.completed,
    },
    chargesPaise: money.charges,
    refundsPaise: money.refunds,
    netRevenuePaise: money.charges - money.refunds,
    customers,
    activeOfferings,
    newEnquiries,
  });
});

// ---------------------------------------------------------------- destinations
const slug = z.string().trim().min(2).max(100).regex(/^[a-z0-9-]+$/, 'Slug may contain lowercase letters, numbers and dashes');
// Image: a full https URL, a photo bundled with the frontend (/places/...), an uploaded photo (/uploads/...), or empty
const url = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === '' || /^\/(places|uploads)\/[\w.-]+$/.test(v) || /^https?:\/\//.test(v), 'Enter a full image URL, or upload a photo');
const DestinationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug,
  state: z.string().trim().min(2).max(100),
  country: z.string().trim().min(2).max(100).default('India'),
  description: z.string().trim().min(10).max(3000),
  imageUrl: url,
  featured: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

adminRouter.get('/destinations', async (_req, res) => {
  res.json({ destinations: await db.select().from(destinations).orderBy(asc(destinations.name)) });
});
adminRouter.post('/destinations', async (req, res) => {
  const body = DestinationSchema.strict().parse(req.body);
  const [row] = await db.insert(destinations).values(body).returning();
  res.status(201).json({ destination: row });
});
adminRouter.patch('/destinations/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const body = patchSchema(DestinationSchema).parse(req.body);
  const [row] = await db.update(destinations).set(body).where(eq(destinations.id, id)).returning();
  if (!row) throw new AppError(404, 'Destination not found', 'NOT_FOUND');
  res.json({ destination: row });
});

// ---------------------------------------------------------------- transport routes (flight/bus/train) & tours
const destinationId = z.coerce.number().int().positive();
const optionalText = (max: number) => z.string().trim().max(max).optional().nullable().transform((v) => v || null);
const RouteSchema = z.object({
  mode: z.enum(TRANSPORT_MODES),
  destinationId,
  operator: z.string().trim().min(2).max(100), // IndiGo, Indian Railways, HRTC…
  serviceNumber: z.string().trim().toUpperCase().min(2).max(20),
  serviceName: optionalText(100), // e.g. Gatimaan Express
  serviceClass: z.string().trim().max(60).default(''), // Economy, 3A AC, Volvo AC Sleeper
  departureCity: z.string().trim().min(2).max(100),
  departurePoint: optionalText(100), // station / airport / bus terminal
  arrivalCity: z.string().trim().min(2).max(100),
  durationMinutes: z.coerce.number().int().min(10).max(4320),
  isActive: z.boolean().default(true),
});
const TourSchema = z.object({
  destinationId,
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(10).max(3000),
  durationDays: z.coerce.number().int().min(1).max(60),
  inclusions: z.string().trim().max(2000).default(''),
  // Optional cover photo. Empty = the site shows a drawn scene of the destination's landmark.
  imageUrl: url.or(z.literal('')).default(''),
  instagramUrl: z
    .string()
    .trim()
    .regex(/^https:\/\/(www\.)?instagram\.com\/(p|reel)\/[A-Za-z0-9_-]+\/?/, 'Use a public Instagram post or reel link, e.g. https://www.instagram.com/p/ABC123/')
    .optional()
    .nullable()
    .or(z.literal('').transform(() => null)),
  isActive: z.boolean().default(true),
});

/** Generic list/create/update for the three catalog tables. Deactivation is done via isActive=false (no deletes). */
function catalogCrud(path: string, anyTable: typeof transportRoutes | typeof tourPackages, schema: z.ZodObject<z.ZodRawShape>, key: string) {
  // Both tables share id + destination_id; the cast keeps the generic code simple.
  const table = anyTable as typeof tourPackages;
  adminRouter.get(`/${path}`, async (_req, res) => {
    const rows = await db
      .select({ item: table, destinationName: destinations.name })
      .from(table)
      .innerJoin(destinations, eq(destinations.id, table.destinationId))
      .orderBy(asc(table.id));
    res.json({ items: rows.map((r) => ({ ...r.item, destinationName: r.destinationName })) });
  });
  adminRouter.post(`/${path}`, async (req, res) => {
    const body = schema.strict().parse(req.body);
    const [row] = await db.insert(table).values(body as never).returning();
    res.status(201).json({ [key]: row });
  });
  adminRouter.patch(`/${path}/:id`, async (req, res) => {
    const { id } = idParam.parse(req.params);
    const body = patchSchema(schema).parse(req.body);
    const [row] = await db.update(table).set(body as never).where(eq(table.id, id)).returning();
    if (!row) throw new AppError(404, 'Item not found', 'NOT_FOUND');
    res.json({ [key]: row });
  });
}
catalogCrud('routes', transportRoutes, RouteSchema, 'route');
catalogCrud('tours', tourPackages, TourSchema, 'tour');

// ---------------------------------------------------------------- offerings & their travel classes
const money = z.coerce.number().int().positive('Price must be greater than 0').max(100_000_000);
const ClassInput = z.object({ code: z.string().trim().toUpperCase().max(20), pricePaise: money, capacity: z.coerce.number().int().min(1).max(10_000) }).strict();
const DEFAULT_CLASS: Record<Mode, string> = { flight: 'ECONOMY', train: '3A', bus: 'AC_SEATER', tour: 'STANDARD' };

const OfferingCreateSchema = z
  .object({
    type: z.enum(['flight', 'bus', 'train', 'tour']),
    parentId: z.coerce.number().int().positive(),
    startAt: z.coerce.date(),
    endAt: z.coerce.date(),
    // Either a list of classes, or a single price + capacity (creates the mode's default class)
    classes: z.array(ClassInput).min(1).max(8).optional(),
    pricePaise: money.optional(),
    capacity: z.coerce.number().int().min(1).max(10_000).optional(),
    isActive: z.boolean().default(true),
  })
  .strict()
  .refine((o) => o.endAt > o.startAt, { message: 'End must be after start', path: ['endAt'] })
  .refine((o) => o.startAt.getTime() > Date.now(), { message: 'Start must be in the future', path: ['startAt'] })
  .refine((o) => o.classes || (o.pricePaise && o.capacity), { message: 'Add at least one class with a price and capacity', path: ['classes'] });

function checkClassCodes(mode: Mode, codes: string[]) {
  for (const c of codes) {
    if (!fareClassDef(mode, c)) {
      throw new AppError(400, `"${c}" is not a ${mode} class. Use one of: ${FARE_CLASS_CATALOG[mode].map((d) => d.code).join(', ')}`, 'BAD_CLASS');
    }
  }
  if (new Set(codes).size !== codes.length) throw new AppError(400, 'Each class can only be added once', 'BAD_CLASS');
}

adminRouter.get('/fare-class-catalog', (_req, res) => {
  res.json({ catalog: FARE_CLASS_CATALOG });
});

adminRouter.get('/offerings', async (req, res) => {
  const f = z
    .object({
      type: z.enum(['flight', 'bus', 'train', 'tour']).optional(),
      destinationId: z.coerce.number().int().positive().optional(),
      status: z.enum(['active', 'inactive', 'all']).default('all'),
    })
    .parse(req.query);
  const where = and(
    f.type ? eq(offerings.type, f.type) : undefined,
    f.destinationId ? eq(offeringDestinationId, f.destinationId) : undefined,
    f.status === 'active' ? eq(offerings.isActive, true) : f.status === 'inactive' ? eq(offerings.isActive, false) : undefined,
  );
  res.json({ offerings: await findOfferings(where, 'start', 500) });
});

adminRouter.post('/offerings', async (req, res) => {
  const body = OfferingCreateSchema.parse(req.body);
  if (body.type !== 'tour') {
    // Friendly message first; the composite foreign key (route_id, type) enforces the same rule in PostgreSQL
    const [route] = await db.select({ mode: transportRoutes.mode }).from(transportRoutes).where(eq(transportRoutes.id, body.parentId));
    if (!route) throw new AppError(404, 'Route not found', 'NOT_FOUND');
    if (route.mode !== body.type) throw new AppError(400, `That route is a ${route.mode} route, not a ${body.type} route`, 'TYPE_MISMATCH');
  }
  const classes = body.classes ?? [{ code: DEFAULT_CLASS[body.type], pricePaise: body.pricePaise!, capacity: body.capacity! }];
  checkClassCodes(body.type, classes.map((c) => c.code));
  const parent = body.type === 'tour' ? { tourPackageId: body.parentId } : { routeId: body.parentId };
  const id = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(offerings)
      .values({
        type: body.type, ...parent, startAt: body.startAt, endAt: body.endAt, isActive: body.isActive,
        pricePaise: Math.min(...classes.map((c) => c.pricePaise)),
        capacity: classes.reduce((n, c) => n + c.capacity, 0),
      })
      .returning();
    await ensureFareClasses(tx, row.id, body.type, classes);
    return row.id;
  });
  res.status(201).json({ offering: await findOfferingById(id) });
});

const OfferingUpdateSchema = z
  .object({
    startAt: z.coerce.date(),
    endAt: z.coerce.date(),
    // Only for offerings with ONE class (e.g. tours). Multi-class offerings are edited per class.
    pricePaise: money,
    capacity: z.coerce.number().int().min(0).max(10_000),
    isActive: z.boolean(),
  })
  .partial()
  .strict();

/** Change one class's price/capacity. Capacity can never go below what is already booked (checked atomically). */
async function updateFareClass(tx: Tx, classId: number, changes: { pricePaise?: number; capacity?: number }) {
  const [row] = await tx
    .update(fareClasses)
    .set(changes)
    .where(and(eq(fareClasses.id, classId), changes.capacity !== undefined ? sql`${fareClasses.bookedCount} <= ${changes.capacity}` : undefined))
    .returning();
  if (!row) {
    const [current] = await tx.select().from(fareClasses).where(eq(fareClasses.id, classId));
    if (!current) throw new AppError(404, 'Class not found', 'NOT_FOUND');
    throw new AppError(409, `Capacity cannot be reduced to ${changes.capacity}: ${current.bookedCount} already booked.`, 'CAPACITY_BELOW_BOOKED', {
      bookedCount: current.bookedCount,
    });
  }
  await syncOfferingTotals(tx, row.offeringId);
  return row;
}

adminRouter.patch('/offerings/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const body = OfferingUpdateSchema.parse(req.body);
  await db.transaction(async (tx) => {
    const [current] = await tx.select().from(offerings).where(eq(offerings.id, id));
    if (!current) throw new AppError(404, 'Offering not found', 'NOT_FOUND');
    if (body.pricePaise !== undefined || body.capacity !== undefined) {
      const classes = await tx.select().from(fareClasses).where(eq(fareClasses.offeringId, id));
      if (classes.length !== 1) {
        throw new AppError(400, 'This offering has several classes. Edit the price and capacity of each class instead.', 'MULTI_CLASS');
      }
      await updateFareClass(tx, classes[0].id, { pricePaise: body.pricePaise, capacity: body.capacity });
    }
    if ((body.startAt || body.endAt) && current.bookedCount > 0) {
      throw new AppError(409, 'Dates cannot be changed once customers have booked. Deactivate it and create a new offering instead.', 'HAS_BOOKINGS');
    }
    const startAt = body.startAt ?? current.startAt;
    const endAt = body.endAt ?? current.endAt;
    if (endAt <= startAt) throw new AppError(400, 'End must be after start', 'VALIDATION_ERROR');
    const { startAt: s1, endAt: e1, isActive } = body;
    if (s1 || e1 || isActive !== undefined) await tx.update(offerings).set({ startAt: s1, endAt: e1, isActive }).where(eq(offerings.id, id));
  });
  // Note: price changes affect only NEW bookings. Existing bookings keep unit_price_paise from booking time.
  res.json({ offering: await findOfferingById(id) });
});

adminRouter.patch('/fare-classes/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const body = z.object({ pricePaise: money, capacity: z.coerce.number().int().min(0).max(10_000) }).partial().strict().parse(req.body);
  const row = await db.transaction((tx) => updateFareClass(tx, id, body));
  res.json({ offering: await findOfferingById(row.offeringId) });
});

adminRouter.post('/offerings/:id/classes', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const body = ClassInput.parse(req.body);
  const [current] = await db.select().from(offerings).where(eq(offerings.id, id));
  if (!current) throw new AppError(404, 'Offering not found', 'NOT_FOUND');
  checkClassCodes(current.type, [body.code]);
  const exists = await db.select({ id: fareClasses.id }).from(fareClasses).where(and(eq(fareClasses.offeringId, id), eq(fareClasses.code, body.code)));
  if (exists.length) throw new AppError(409, 'This class is already on the offering', 'DUPLICATE');
  await db.transaction((tx) => ensureFareClasses(tx, id, current.type, [body]));
  res.status(201).json({ offering: await findOfferingById(id) });
});

// ---------------------------------------------------------------- bookings
adminRouter.get('/bookings', async (req, res) => {
  const f = z
    .object({
      status: z.enum(['confirmed', 'cancelled', 'payment_failed']).optional(),
      // Trip phase, derived from dates (only for confirmed bookings): what customers see as Upcoming / In progress / Completed
      phase: z.enum(['upcoming', 'in_progress', 'completed']).optional(),
      type: z.enum(['flight', 'bus', 'train', 'tour']).optional(),
      q: z.string().trim().max(100).optional(), // reference or customer email/name
      from: dateOnly.optional(),
      to: dateOnly.optional(),
    })
    .parse(req.query);
  const conditions: (SQL | undefined)[] = [];
  if (f.status) conditions.push(eq(bookings.status, f.status));
  if (f.type) conditions.push(sql`${bookings.offeringId} in (select id from offerings where type = ${f.type})`);
  if (f.phase) {
    // Same rule as the UI: an admin override wins, otherwise the travel dates decide
    conditions.push(eq(bookings.status, 'confirmed'));
    conditions.push(sql`exists (select 1 from offerings o where o.id = ${bookings.offeringId} and ${phaseSql[f.phase]})`);
  }
  if (f.from) conditions.push(gte(bookings.createdAt, istStartOfDay(f.from)));
  if (f.to) conditions.push(lte(bookings.createdAt, istEndOfDay(f.to)));
  if (f.q) {
    const like = `%${f.q}%`;
    conditions.push(
      or(
        ilike(bookings.reference, like),
        sql`${bookings.userId} in (select id from users where email ilike ${like} or name ilike ${like})`,
      ),
    );
  }
  const list = await bookingsWithDetails(and(...conditions));
  const people = await db.select({ id: users.id, name: users.name, email: users.email }).from(users);
  res.json({
    bookings: list.slice(0, 500).map((b) => ({ ...b, customer: people.find((p) => p.id === b.userId) })),
  });
});

/** Admin cancels an upcoming booking on the customer's behalf: same transaction rules, full refund. */
adminRouter.post('/bookings/:id/cancel', async (req, res) => {
  const { id } = idParam.parse(req.params);
  res.json(await cancelBooking(null, id));
});

/** Admin: mark a confirmed trip Upcoming or Completed by hand, or 'auto' to follow the travel dates again. */
adminRouter.patch('/bookings/:id/phase', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const { phase } = z.object({ phase: z.enum(['upcoming', 'completed', 'auto']) }).strict().parse(req.body);
  await setTripPhase(id, phase);
  const [booking] = await bookingsWithDetails(eq(bookings.id, id));
  res.json({ booking });
});

// ---------------------------------------------------------------- users & enquiries
adminRouter.get('/users', async (_req, res) => {
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      role: users.role,
      createdAt: users.createdAt,
      bookingCount: sql<number>`(select count(*)::int from bookings b where b.user_id = ${users.id})`,
    })
    .from(users)
    .orderBy(desc(users.createdAt));
  res.json({ users: rows });
});

/** Admins can create another admin account (public sign-up only ever creates customers). */
adminRouter.post('/users', async (req, res) => {
  const body = z
    .object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
      email,
      password: z.string().min(8, 'Password must be at least 8 characters').max(100),
    })
    .strict()
    .parse(req.body);
  const exists = await db.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = ${body.email}`);
  if (exists.length) throw new AppError(409, 'An account with this email already exists', 'EMAIL_TAKEN');
  const [user] = await db
    .insert(users)
    .values({ name: body.name, email: body.email, passwordHash: await bcrypt.hash(body.password, 10), role: 'admin' })
    .returning({ id: users.id, name: users.name, email: users.email, role: users.role, createdAt: users.createdAt });
  res.status(201).json({ user });
});

/** Promote a customer to admin or demote an admin. You cannot demote yourself or the last admin. */
adminRouter.patch('/users/:id/role', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const { role } = z.object({ role: z.enum(['customer', 'admin']) }).strict().parse(req.body);
  if (id === req.user!.id && role !== 'admin') throw new AppError(409, 'You cannot remove your own admin access', 'SELF_DEMOTE');
  const user = await db.transaction(async (tx) => {
    if (role === 'customer') {
      const [{ n }] = await tx.select({ n: count() }).from(users).where(eq(users.role, 'admin'));
      if (n <= 1) throw new AppError(409, 'There must always be at least one admin', 'LAST_ADMIN');
    }
    const [row] = await tx
      .update(users)
      .set({ role })
      .where(eq(users.id, id))
      .returning({ id: users.id, name: users.name, email: users.email, role: users.role });
    if (!row) throw new AppError(404, 'User not found', 'NOT_FOUND');
    return row;
  });
  res.json({ user });
});

adminRouter.get('/enquiries', async (_req, res) => {
  res.json({ enquiries: await db.select().from(enquiries).orderBy(desc(enquiries.createdAt)) });
});

adminRouter.patch('/enquiries/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const body = z.object({ status: z.enum(['new', 'read']) }).strict().parse(req.body);
  const [row] = await db.update(enquiries).set(body).where(eq(enquiries.id, id)).returning();
  if (!row) throw new AppError(404, 'Enquiry not found', 'NOT_FOUND');
  res.json({ enquiry: row });
});
