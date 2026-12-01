/**
 * TravelVista database schema (Drizzle ORM -> PostgreSQL 16).
 *
 * Money is always stored as integer PAISE (1 INR = 100 paise) to avoid
 * floating-point rounding errors.
 *
 * Catalog tables describe WHAT can be sold:
 *   - transport_routes: a flight, bus or train service between two cities (mode = flight | bus | train)
 *   - tour_packages:    a guided multi-day itinerary
 * An OFFERING is the specific dated thing a customer books (one departure of a
 * route, or one departure of a tour). It owns the price and the capacity.
 * Bookings always point at an offering.
 */
import { sql } from 'drizzle-orm';
import { ALL_FARE_CLASS_CODES } from '../lib/fareClasses.js';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';

export const userRole = pgEnum('user_role', ['customer', 'admin']);
/** flight, bus and train are TRANSPORT modes; tour is a package. Shared by offerings.type and transport_routes.mode. */
export const offeringType = pgEnum('offering_type', ['flight', 'bus', 'train', 'tour']);
export const TRANSPORT_MODES = ['flight', 'bus', 'train'] as const;
export type TransportMode = (typeof TRANSPORT_MODES)[number];
export const bookingStatus = pgEnum('booking_status', ['confirmed', 'cancelled', 'payment_failed']);
export const paymentType = pgEnum('payment_type', ['charge', 'refund']);
export const paymentStatus = pgEnum('payment_status', ['success', 'failed']);
export const enquiryStatus = pgEnum('enquiry_status', ['new', 'read']);
/** Admin override of the trip phase that is normally worked out from the travel dates */
export const tripPhaseOverride = pgEnum('trip_phase_override', ['upcoming', 'completed']);

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    name: varchar('name', { length: 100 }).notNull(),
    email: varchar('email', { length: 255 }).notNull(),
    phone: varchar('phone', { length: 20 }),
    passwordHash: text('password_hash').notNull(),
    role: userRole('role').notNull().default('customer'),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('users_email_unique').on(sql`lower(${t.email})`)],
);

export const destinations = pgTable('destinations', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  state: varchar('state', { length: 100 }).notNull(),
  country: varchar('country', { length: 100 }).notNull().default('India'),
  description: text('description').notNull(),
  imageUrl: text('image_url').notNull(),
  featured: boolean('featured').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: createdAt(),
});

/** A scheduled flight, bus or train service. Its dated departures are offerings. */
export const transportRoutes = pgTable(
  'transport_routes',
  {
    id: serial('id').primaryKey(),
    mode: offeringType('mode').notNull(),
    // The arrival destination of the route
    destinationId: integer('destination_id')
      .notNull()
      .references(() => destinations.id, { onDelete: 'restrict' }),
    operator: varchar('operator', { length: 100 }).notNull(), // IndiGo, Indian Railways, HRTC...
    serviceNumber: varchar('service_number', { length: 20 }).notNull(), // 6E-2141, 12049, HRTC-201
    serviceName: varchar('service_name', { length: 100 }), // e.g. "Gatimaan Express" (optional)
    serviceClass: varchar('service_class', { length: 60 }).notNull().default(''), // Economy, 3A AC, Volvo AC Sleeper
    departureCity: varchar('departure_city', { length: 100 }).notNull(), // city used by the "From" filter
    departurePoint: varchar('departure_point', { length: 100 }), // exact station / terminal, e.g. "New Delhi (NDLS)"
    arrivalCity: varchar('arrival_city', { length: 100 }).notNull(),
    durationMinutes: integer('duration_minutes').notNull(),
    // Where the data came from, e.g. "Timetable: DataMeet open data (CC0, c. 2016). Fare estimated."
    sourceNote: varchar('source_note', { length: 200 }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('transport_routes_mode_number_unique').on(t.mode, t.serviceNumber),
    // Target of the composite foreign key from offerings (route_id, type)
    unique('transport_routes_id_mode_unique').on(t.id, t.mode),
    check('transport_routes_mode_is_transport', sql`${t.mode} IN ('flight', 'bus', 'train')`),
    check('transport_routes_duration_positive', sql`${t.durationMinutes} > 0`),
  ],
);

export const tourPackages = pgTable(
  'tour_packages',
  {
    id: serial('id').primaryKey(),
    destinationId: integer('destination_id')
      .notNull()
      .references(() => destinations.id, { onDelete: 'restrict' }),
    title: varchar('title', { length: 150 }).notNull(),
    description: text('description').notNull(),
    durationDays: integer('duration_days').notNull(),
    inclusions: text('inclusions').notNull().default(''),
    imageUrl: text('image_url').notNull(),
    // Optional public Instagram post/reel shown on the tour page with Instagram's official embed
    instagramUrl: text('instagram_url'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('tour_packages_destination_title_unique').on(t.destinationId, t.title),
    check('tour_packages_duration_positive', sql`${t.durationDays} > 0`),
    check('tour_packages_instagram_url_valid', sql`${t.instagramUrl} IS NULL OR ${t.instagramUrl} ~ '^https://(www\\.)?instagram\\.com/(p|reel)/[A-Za-z0-9_-]+/?'`),
  ],
);

export const offerings = pgTable(
  'offerings',
  {
    id: serial('id').primaryKey(),
    type: offeringType('type').notNull(),
    routeId: integer('route_id'),
    tourPackageId: integer('tour_package_id').references(() => tourPackages.id, { onDelete: 'restrict' }),
    // flight/bus/train: departure/arrival time; tour: start/end
    startAt: timestamp('start_at', { withTimezone: true }).notNull(),
    endAt: timestamp('end_at', { withTimezone: true }).notNull(),
    // flight/bus/train: per seat; tour: per person
    pricePaise: integer('price_paise').notNull(),
    capacity: integer('capacity').notNull(),
    bookedCount: integer('booked_count').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    // Composite FK: a "train" offering can only point at a route whose mode is "train" (and so on).
    foreignKey({
      name: 'offerings_route_matches_type_fk',
      columns: [t.routeId, t.type],
      foreignColumns: [transportRoutes.id, transportRoutes.mode],
    }).onDelete('restrict'),
    // Exactly one parent: a transport route OR a tour package
    check(
      'offerings_exactly_one_parent',
      sql`(${t.type} IN ('flight', 'bus', 'train') AND ${t.routeId} IS NOT NULL AND ${t.tourPackageId} IS NULL)
       OR (${t.type} = 'tour' AND ${t.tourPackageId} IS NOT NULL AND ${t.routeId} IS NULL)`,
    ),
    check('offerings_dates_valid', sql`${t.endAt} > ${t.startAt}`),
    check('offerings_price_positive', sql`${t.pricePaise} > 0`),
    check('offerings_capacity_non_negative', sql`${t.capacity} >= 0`),
    // The database itself refuses overbooking, even if application code had a bug
    check('offerings_booked_within_capacity', sql`${t.bookedCount} >= 0 AND ${t.bookedCount} <= ${t.capacity}`),
    uniqueIndex('offerings_route_departure_unique').on(t.routeId, t.startAt),
    uniqueIndex('offerings_tour_departure_unique').on(t.tourPackageId, t.startAt),
    index('offerings_type_start_idx').on(t.type, t.startAt),
  ],
);

/**
 * A travel class on one dated offering (Sleeper / 3A / Economy / Business / AC Sleeper / Standard ...).
 * Inventory and price live here; offerings.capacity / booked_count / price_paise are kept as the
 * totals and the lowest ("from") price by the booking service in the same transaction.
 */
export const fareClasses = pgTable(
  'fare_classes',
  {
    id: serial('id').primaryKey(),
    offeringId: integer('offering_id')
      .notNull()
      .references(() => offerings.id, { onDelete: 'restrict' }),
    code: varchar('code', { length: 20 }).notNull(),
    label: varchar('label', { length: 60 }).notNull(),
    pricePaise: integer('price_paise').notNull(),
    capacity: integer('capacity').notNull(),
    bookedCount: integer('booked_count').notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('fare_classes_offering_code_unique').on(t.offeringId, t.code),
    check('fare_classes_code_known', sql.raw(`code IN (${ALL_FARE_CLASS_CODES.map((c) => `'${c}'`).join(', ')})`)),
    check('fare_classes_price_positive', sql`${t.pricePaise} > 0`),
    check('fare_classes_capacity_non_negative', sql`${t.capacity} >= 0`),
    // Per-class overbooking guard
    check('fare_classes_booked_within_capacity', sql`${t.bookedCount} >= 0 AND ${t.bookedCount} <= ${t.capacity}`),
  ],
);

export const bookings = pgTable(
  'bookings',
  {
    id: serial('id').primaryKey(),
    reference: varchar('reference', { length: 20 }).notNull().unique(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    offeringId: integer('offering_id')
      .notNull()
      .references(() => offerings.id, { onDelete: 'restrict' }),
    // The travel class booked (Sleeper, Economy, AC Sleeper, Standard ...)
    fareClassId: integer('fare_class_id')
      .notNull()
      .references(() => fareClasses.id, { onDelete: 'restrict' }),
    quantity: integer('quantity').notNull(),
    unitPricePaise: integer('unit_price_paise').notNull(),
    subtotalPaise: integer('subtotal_paise').notNull(),
    taxPaise: integer('tax_paise').notNull(),
    totalPaise: integer('total_paise').notNull(),
    status: bookingStatus('status').notNull(),
    // NULL = follow the travel dates (Upcoming -> In progress -> Completed). Set by an admin to force a phase.
    tripPhaseOverride: tripPhaseOverride('trip_phase_override'),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
  },
  (t) => [
    check('bookings_quantity_positive', sql`${t.quantity} > 0`),
    check('bookings_amounts_valid', sql`${t.unitPricePaise} > 0 AND ${t.subtotalPaise} >= 0 AND ${t.taxPaise} >= 0 AND ${t.totalPaise} = ${t.subtotalPaise} + ${t.taxPaise}`),
    check('bookings_cancelled_at_matches', sql`(${t.status} = 'cancelled') = (${t.cancelledAt} IS NOT NULL)`),
    index('bookings_user_idx').on(t.userId),
    index('bookings_offering_idx').on(t.offeringId),
    index('bookings_fare_class_idx').on(t.fareClassId),
  ],
);

export const payments = pgTable(
  'payments',
  {
    id: serial('id').primaryKey(),
    bookingId: integer('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'restrict' }),
    type: paymentType('type').notNull(),
    status: paymentStatus('status').notNull(),
    amountPaise: integer('amount_paise').notNull(),
    method: varchar('method', { length: 30 }).notNull().default('simulated'),
    // A short human-readable reason: "Initial booking", "Quantity 2 -> 3", "Cancellation refund"
    description: varchar('description', { length: 200 }).notNull(),
    transactionRef: varchar('transaction_ref', { length: 30 }).notNull().unique(),
    createdAt: createdAt(),
  },
  (t) => [
    check('payments_amount_positive', sql`${t.amountPaise} > 0`),
    index('payments_booking_idx').on(t.bookingId),
  ],
);

export const reviews = pgTable(
  'reviews',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    tourPackageId: integer('tour_package_id')
      .notNull()
      .references(() => tourPackages.id, { onDelete: 'restrict' }),
    bookingId: integer('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'restrict' }),
    rating: integer('rating').notNull(),
    comment: text('comment').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('reviews_one_per_user_tour').on(t.userId, t.tourPackageId),
    check('reviews_rating_range', sql`${t.rating} BETWEEN 1 AND 5`),
  ],
);

export const enquiries = pgTable('enquiries', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  name: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  subject: varchar('subject', { length: 150 }).notNull(),
  message: text('message').notNull(),
  status: enquiryStatus('status').notNull().default('new'),
  createdAt: createdAt(),
});

export type User = typeof users.$inferSelect;
export type Offering = typeof offerings.$inferSelect;
export type Booking = typeof bookings.$inferSelect;
export type FareClass = typeof fareClasses.$inferSelect;
