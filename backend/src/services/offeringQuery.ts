/**
 * One reusable query that turns an offering row + its parent (flight/hotel/tour)
 * + destination into a flat, frontend-friendly object.
 */
import { and, asc, desc, eq, sql, type SQL } from 'drizzle-orm';
import { db, type Tx } from '../db/index.js';
import { destinations, flights, hotels, offerings, tourPackages } from '../db/schema.js';

/** destination_id of whichever parent the offering belongs to */
export const offeringDestinationId = sql<number>`coalesce(${flights.destinationId}, ${hotels.destinationId}, ${tourPackages.destinationId})`;

/** Parent catalog item is still active (deactivating a hotel hides all its stays) */
export const parentIsActive = sql<boolean>`coalesce(${flights.isActive}, ${hotels.isActive}, ${tourPackages.isActive})`;

const selection = {
  offering: offerings,
  flight: flights,
  hotel: hotels,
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
    .leftJoin(flights, eq(offerings.flightId, flights.id))
    .leftJoin(hotels, eq(offerings.hotelId, hotels.id))
    .leftJoin(tourPackages, eq(offerings.tourPackageId, tourPackages.id))
    .innerJoin(destinations, eq(destinations.id, offeringDestinationId))
    .$dynamic();
}

type Row = Awaited<ReturnType<ReturnType<typeof baseOfferingQuery>['execute']>>[number];

export function toOfferingDto(row: Row) {
  const o = row.offering;
  let title = '';
  let subtitle = '';
  let imageUrl = row.destination.imageUrl;
  let unitLabel = 'unit';
  if (o.type === 'flight' && row.flight) {
    title = `${row.flight.airline} ${row.flight.flightNumber}`;
    subtitle = `${row.flight.departureCity} → ${row.flight.arrivalCity}`;
    unitLabel = 'seat';
  } else if (o.type === 'hotel' && row.hotel) {
    const nights = Math.round((o.endAt.getTime() - o.startAt.getTime()) / 86_400_000);
    title = row.hotel.name;
    subtitle = `${nights} night${nights === 1 ? '' : 's'} · ${row.hotel.starRating}★ · ${row.destination.name}`;
    imageUrl = row.hotel.imageUrl;
    unitLabel = 'room';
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
    flight: row.flight,
    hotel: row.hotel,
    tour: row.tour,
  };
}

export type OfferingDto = ReturnType<typeof toOfferingDto>;

export async function findOfferings(where: SQL | undefined, order: 'start' | 'newest' = 'start', limit = 200) {
  const rows = await baseOfferingQuery()
    .where(where)
    .orderBy(order === 'start' ? asc(offerings.startAt) : desc(offerings.id))
    .limit(limit);
  return rows.map(toOfferingDto);
}

export async function findOfferingById(id: number, conn: typeof db | Tx = db) {
  const [row] = await baseOfferingQuery(conn).where(and(eq(offerings.id, id)));
  return row ? toOfferingDto(row) : undefined;
}
