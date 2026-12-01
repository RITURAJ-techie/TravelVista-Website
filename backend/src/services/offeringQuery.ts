/**
 * One reusable query that turns an offering row + its parent (transport route or tour)
 * + destination into a flat, frontend-friendly object.
 */
import { and, asc, desc, eq, sql, type SQL } from 'drizzle-orm';
import { db, type Tx } from '../db/index.js';
import { destinations, offerings, tourPackages, transportRoutes } from '../db/schema.js';
import { classesForOfferings, type FareClassDto } from './fareClassService.js';

/** destination_id of whichever parent the offering belongs to */
export const offeringDestinationId = sql<number>`coalesce(${transportRoutes.destinationId}, ${tourPackages.destinationId})`;

/** Parent catalog item is still active (deactivating a route hides all its departures) */
export const parentIsActive = sql<boolean>`coalesce(${transportRoutes.isActive}, ${tourPackages.isActive})`;

const selection = {
  offering: offerings,
  route: transportRoutes,
  tour: tourPackages,
  destination: {
    id: destinations.id,
    name: destinations.name,
    slug: destinations.slug,
    state: destinations.state,
    imageUrl: destinations.imageUrl,
  },
  parentActive: parentIsActive,
};

export function baseOfferingQuery(conn: typeof db | Tx = db) {
  return conn
    .select(selection)
    .from(offerings)
    .leftJoin(transportRoutes, eq(offerings.routeId, transportRoutes.id))
    .leftJoin(tourPackages, eq(offerings.tourPackageId, tourPackages.id))
    .innerJoin(destinations, eq(destinations.id, offeringDestinationId))
    .$dynamic();
}

type Row = Awaited<ReturnType<ReturnType<typeof baseOfferingQuery>['execute']>>[number];

export function toOfferingDto(row: Row) {
  const o = row.offering;
  let title = '';
  let subtitle = '';
  // Flights, trains and buses use drawn landmark scenes in the UI (no photos); tours may have an optional cover photo
  let imageUrl = '';
  let unitLabel = 'seat';
  if (row.route) {
    const r = row.route;
    title = r.serviceName ? `${r.serviceName} ${r.serviceNumber}` : `${r.operator} ${r.serviceNumber}`;
    // Classes (Sleeper, 3A, Economy, AC Sleeper...) are listed separately, so the subtitle is just the route
    subtitle = `${r.departureCity} → ${r.arrivalCity}`;
  } else if (o.type === 'tour' && row.tour) {
    title = row.tour.title;
    subtitle = `${row.tour.durationDays} days · ${row.destination.name}`;
    imageUrl = row.tour.imageUrl;
    unitLabel = 'person';
  }
  const now = Date.now();
  return {
    id: o.id,
    type: o.type,
    title,
    subtitle,
    imageUrl,
    unitLabel,
    destination: row.destination,
    startAt: o.startAt.toISOString(),
    endAt: o.endAt.toISOString(),
    pricePaise: o.pricePaise,
    capacity: o.capacity,
    bookedCount: o.bookedCount,
    remaining: o.capacity - o.bookedCount,
    isActive: o.isActive,
    parentActive: row.parentActive,
    hasStarted: o.startAt.getTime() <= now,
    hasEnded: o.endAt.getTime() <= now,
    bookable: o.isActive && row.parentActive && o.startAt.getTime() > now && o.capacity - o.bookedCount > 0,
    route: row.route,
    tour: row.tour,
    /** Travel classes with their own price and seats (filled in by withClasses) */
    fareClasses: [] as FareClassDto[],
  };
}

export type OfferingDto = ReturnType<typeof toOfferingDto>;

async function withClasses(list: OfferingDto[], conn: typeof db | Tx = db) {
  const map = await classesForOfferings(list, conn);
  for (const o of list) o.fareClasses = map.get(o.id) ?? [];
  return list;
}

export async function findOfferings(where: SQL | undefined, order: 'start' | 'newest' = 'start', limit = 200) {
  const rows = await baseOfferingQuery()
    .where(where)
    .orderBy(order === 'start' ? asc(offerings.startAt) : desc(offerings.id))
    .limit(limit);
  return withClasses(rows.map(toOfferingDto));
}

export async function findOfferingById(id: number, conn: typeof db | Tx = db) {
  const [row] = await baseOfferingQuery(conn).where(and(eq(offerings.id, id)));
  if (!row) return undefined;
  const [dto] = await withClasses([toOfferingDto(row)], conn);
  return dto;
}
