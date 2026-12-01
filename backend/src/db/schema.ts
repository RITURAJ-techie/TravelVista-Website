/**
 * TravelVista database schema (Drizzle ORM -> PostgreSQL 16).
 *
 * Money is always stored as integer PAISE (1 INR = 100 paise) to avoid
 * floating-point rounding errors.
 *
 * Catalog tables (flights, hotels, tour_packages) describe WHAT can be sold.
 * An OFFERING is the specific dated thing a customer books (a flight departure,
 * a hotel stay with fixed check-in/check-out, or a tour departure). It owns the
 * price and the capacity. Bookings always point at an offering.
 */
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';

export const userRole = pgEnum('user_role', ['customer', 'admin']);
export const offeringType = pgEnum('offering_type', ['flight', 'hotel', 'tour']);
export const bookingStatus = pgEnum('booking_status', ['confirmed', 'cancelled', 'payment_failed']);
export const paymentType = pgEnum('payment_type', ['charge', 'refund']);
export const paymentStatus = pgEnum('payment_status', ['success', 'failed']);
export const enquiryStatus = pgEnum('enquiry_status', ['new', 'read']);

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

export const flights = pgTable(
  'flights',
  {
    id: serial('id').primaryKey(),
    // The arrival destination of the route
    destinationId: integer('destination_id')
      .notNull()
      .references(() => destinations.id, { onDelete: 'restrict' }),
    airline: varchar('airline', { length: 100 }).notNull(),
    flightNumber: varchar('flight_number', { length: 20 }).notNull(),
    departureCity: varchar('departure_city', { length: 100 }).notNull(),
    arrivalCity: varchar('arrival_city', { length: 100 }).notNull(),
    durationMinutes: integer('duration_minutes').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('flights_number_unique').on(t.flightNumber),
    check('flights_duration_positive', sql`${t.durationMinutes} > 0`),
  ],
);

export const hotels = pgTable(
  'hotels',
  {
    id: serial('id').primaryKey(),
    destinationId: integer('destination_id')
      .notNull()
      .references(() => destinations.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 150 }).notNull(),
    address: text('address').notNull(),
    starRating: integer('star_rating').notNull(),
    amenities: text('amenities').notNull().default(''),
    description: text('description').notNull().default(''),
    imageUrl: text('image_url').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('hotels_destination_name_unique').on(t.destinationId, t.name),
    check('hotels_star_rating_range', sql`${t.starRating} BETWEEN 1 AND 5`),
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
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('tour_packages_destination_title_unique').on(t.destinationId, t.title),
    check('tour_packages_duration_positive', sql`${t.durationDays} > 0`),
  ],
);

export const offerings = pgTable(
  'offerings',
  {
    id: serial('id').primaryKey(),
    type: offeringType('type').notNull(),
    flightId: integer('flight_id').references(() => flights.id, { onDelete: 'restrict' }),
    hotelId: integer('hotel_id').references(() => hotels.id, { onDelete: 'restrict' }),
    tourPackageId: integer('tour_package_id').references(() => tourPackages.id, { onDelete: 'restrict' }),
    // flight: departure/arrival time; hotel: check-in/check-out; tour: start/end
    startAt: timestamp('start_at', { withTimezone: true }).notNull(),
    endAt: timestamp('end_at', { withTimezone: true }).notNull(),
    // flight: per seat; hotel: per room for the full stay; tour: per person
    pricePaise: integer('price_paise').notNull(),
    capacity: integer('capacity').notNull(),
    bookedCount: integer('booked_count').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    // Exactly one parent, and it must match the type
    check(
      'offerings_exactly_one_parent',
      sql`(${t.type} = 'flight' AND ${t.flightId} IS NOT NULL AND ${t.hotelId} IS NULL AND ${t.tourPackageId} IS NULL)
       OR (${t.type} = 'hotel' AND ${t.hotelId} IS NOT NULL AND ${t.flightId} IS NULL AND ${t.tourPackageId} IS NULL)
       OR (${t.type} = 'tour' AND ${t.tourPackageId} IS NOT NULL AND ${t.flightId} IS NULL AND ${t.hotelId} IS NULL)`,
    ),
    check('offerings_dates_valid', sql`${t.endAt} > ${t.startAt}`),
    check('offerings_price_positive', sql`${t.pricePaise} > 0`),
    check('offerings_capacity_non_negative', sql`${t.capacity} >= 0`),
    // The database itself refuses overbooking, even if application code had a bug
    check('offerings_booked_within_capacity', sql`${t.bookedCount} >= 0 AND ${t.bookedCount} <= ${t.capacity}`),
    uniqueIndex('offerings_flight_departure_unique').on(t.flightId, t.startAt),
    uniqueIndex('offerings_hotel_stay_unique').on(t.hotelId, t.startAt, t.endAt),
    uniqueIndex('offerings_tour_departure_unique').on(t.tourPackageId, t.startAt),
    index('offerings_type_start_idx').on(t.type, t.startAt),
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
    quantity: integer('quantity').notNull(),
    unitPricePaise: integer('unit_price_paise').notNull(),
    subtotalPaise: integer('subtotal_paise').notNull(),
    taxPaise: integer('tax_paise').notNull(),
    totalPaise: integer('total_paise').notNull(),
    status: bookingStatus('status').notNull(),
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
