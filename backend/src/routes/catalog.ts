/** Public, read-only browsing. No login required. */
import { Router } from 'express';
import { and, asc, avg, count, desc, eq, gt, gte, ilike, lte, or, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.js';
import { destinations, offerings, reviews, tourPackages, TRANSPORT_MODES, transportRoutes, users } from '../db/schema.js';
import { AppError } from '../lib/errors.js';
import { dateOnly, idParam, istEndOfDay, istStartOfDay, optionalBool, rupeesToPaise } from '../lib/validation.js';
import { findOfferingById, findOfferings, offeringDestinationId, parentIsActive } from '../services/offeringQuery.js';

export const catalogRouter = Router();

catalogRouter.get('/destinations', async (req, res) => {
  const q = z.object({ featured: optionalBool }).parse(req.query);
  const where = and(eq(destinations.isActive, true), q.featured ? eq(destinations.featured, true) : undefined);
  const rows = await db.select().from(destinations).where(where).orderBy(desc(destinations.featured), asc(destinations.name));
  // Count upcoming bookable offerings per destination
  const counts = await db
    .select({ destinationId: offeringDestinationId, type: offerings.type, n: count() })
    .from(offerings)
    .leftJoin(transportRoutes, eq(offerings.routeId, transportRoutes.id))
    .leftJoin(tourPackages, eq(offerings.tourPackageId, tourPackages.id))
    .where(and(eq(offerings.isActive, true), eq(parentIsActive, true), gt(offerings.startAt, sql`now()`)))
    .groupBy(offeringDestinationId, offerings.type);
  res.json({
    destinations: rows.map((d) => ({
      ...d,
      counts: {
        flight: counts.find((c) => c.destinationId === d.id && c.type === 'flight')?.n ?? 0,
        train: counts.find((c) => c.destinationId === d.id && c.type === 'train')?.n ?? 0,
        bus: counts.find((c) => c.destinationId === d.id && c.type === 'bus')?.n ?? 0,
        tour: counts.find((c) => c.destinationId === d.id && c.type === 'tour')?.n ?? 0,
      },
    })),
  });
});

catalogRouter.get('/destinations/:slug', async (req, res) => {
  const slug = z.string().max(100).parse(req.params.slug);
  const [destination] = await db.select().from(destinations).where(and(eq(destinations.slug, slug), eq(destinations.isActive, true)));
  if (!destination) throw new AppError(404, 'Destination not found', 'NOT_FOUND');
  const upcoming = await findOfferings(
    and(eq(offeringDestinationId, destination.id), eq(offerings.isActive, true), eq(parentIsActive, true), gt(offerings.startAt, sql`now()`)),
  );
  res.json({ destination, offerings: upcoming });
});

const OfferingFilters = z.object({
  type: z.enum(['flight', 'bus', 'train', 'tour']).optional(),
  destination: z.string().max(100).optional(), // slug
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  minPrice: z.coerce.number().nonnegative().optional(), // rupees
  maxPrice: z.coerce.number().nonnegative().optional(), // rupees
  departureCity: z.string().max(100).optional(),
  fareClass: z.string().trim().toUpperCase().max(20).optional(), // only offerings that run this class (e.g. 1A, BUSINESS, AC_SLEEPER)
  q: z.string().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

catalogRouter.get('/offerings', async (req, res) => {
  const f = OfferingFilters.parse(req.query);
  const conditions: (SQL | undefined)[] = [
    eq(offerings.isActive, true),
    eq(parentIsActive, true),
    eq(destinations.isActive, true),
    gt(offerings.startAt, sql`now()`),
  ];
  if (f.type) conditions.push(eq(offerings.type, f.type));
  if (f.destination) conditions.push(eq(destinations.slug, f.destination));
  if (f.from) conditions.push(gte(offerings.startAt, istStartOfDay(f.from)));
  if (f.to) conditions.push(lte(offerings.startAt, istEndOfDay(f.to)));
  if (f.minPrice !== undefined) conditions.push(gte(offerings.pricePaise, rupeesToPaise(f.minPrice)));
  if (f.maxPrice !== undefined) conditions.push(lte(offerings.pricePaise, rupeesToPaise(f.maxPrice)));
  if (f.fareClass) conditions.push(sql`exists (select 1 from fare_classes fc where fc.offering_id = ${offerings.id} and fc.code = ${f.fareClass})`);
  if (f.departureCity) conditions.push(ilike(transportRoutes.departureCity, f.departureCity));
  if (f.q) {
    const like = `%${f.q}%`;
    conditions.push(or(ilike(destinations.name, like), ilike(tourPackages.title, like), ilike(transportRoutes.operator, like), ilike(transportRoutes.serviceName, like)));
  }
  const list = await findOfferings(and(...conditions), 'start', f.limit);
  res.json({ offerings: list });
});

catalogRouter.get('/offerings/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const offering = await findOfferingById(id);
  if (!offering) throw new AppError(404, 'Offering not found', 'NOT_FOUND');
  let tourReviews: unknown[] = [];
  let rating: { average: number | null; count: number } | null = null;
  if (offering.type === 'tour' && offering.tour) {
    tourReviews = await db
      .select({ id: reviews.id, rating: reviews.rating, comment: reviews.comment, createdAt: reviews.createdAt, author: users.name })
      .from(reviews)
      .innerJoin(users, eq(users.id, reviews.userId))
      .where(eq(reviews.tourPackageId, offering.tour.id))
      .orderBy(desc(reviews.createdAt));
    const [agg] = await db
      .select({ average: avg(reviews.rating), count: count() })
      .from(reviews)
      .where(eq(reviews.tourPackageId, offering.tour.id));
    rating = { average: agg.average ? Number(Number(agg.average).toFixed(1)) : null, count: agg.count };
  }
  res.json({ offering, reviews: tourReviews, rating });
});

/** Departure cities for the "From" filter, optionally for one mode (?mode=flight|bus|train) */
catalogRouter.get('/departure-cities', async (req, res) => {
  const { mode } = z.object({ mode: z.enum(TRANSPORT_MODES).optional() }).parse(req.query);
  const rows = await db
    .selectDistinct({ city: transportRoutes.departureCity })
    .from(transportRoutes)
    .where(and(eq(transportRoutes.isActive, true), mode ? eq(transportRoutes.mode, mode) : undefined))
    .orderBy(asc(transportRoutes.departureCity));
  res.json({ cities: rows.map((r) => r.city) });
});
