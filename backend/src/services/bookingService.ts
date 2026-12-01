/**
 * Booking rules. Every function runs inside ONE PostgreSQL transaction, so
 * either all of its writes happen or none do.
 *
 * Overbooking protection: availability is reserved with a single conditional
 * UPDATE:
 *
 *   UPDATE offerings SET booked_count = booked_count + $q
 *   WHERE id = $id AND booked_count + $q <= capacity AND ...
 *   RETURNING *
 *
 * PostgreSQL locks the offering row while updating it. If two customers race
 * for the last seat, the second UPDATE waits for the first transaction, then
 * re-checks the WHERE clause against the new booked_count, matches 0 rows, and
 * we report "sold out". A CHECK constraint (booked_count <= capacity) is a
 * second safety net at the database level.
 */
import { and, desc, eq, gt, gte, inArray, sql, type SQL } from 'drizzle-orm';
import { db, type Tx } from '../db/index.js';
import { bookings, offerings, payments } from '../db/schema.js';
import { AppError } from '../lib/errors.js';
import { computePrice } from '../lib/pricing.js';
import { bookingReference, transactionReference } from '../lib/refs.js';
import { findOfferingById, type OfferingDto } from './offeringQuery.js';

export type SimulatedOutcome = 'success' | 'failure';

export const MAX_QUANTITY = 10;

function availabilityError(offering: OfferingDto, requested: number): AppError {
  if (!offering.isActive || !offering.parentActive) {
    return new AppError(409, 'This offering is no longer available for booking.', 'OFFERING_INACTIVE');
  }
  if (offering.hasStarted) {
    return new AppError(409, 'This offering has already started and can no longer be booked.', 'OFFERING_STARTED');
  }
  if (offering.remaining <= 0) {
    return new AppError(409, `Sorry, this ${offering.type === 'tour' ? 'tour' : offering.type} is sold out.`, 'SOLD_OUT', { remaining: 0 });
  }
  return new AppError(
    409,
    `Only ${offering.remaining} ${offering.unitLabel}${offering.remaining === 1 ? '' : 's'} left, but you asked for ${requested}.`,
    'NOT_ENOUGH_AVAILABILITY',
    { remaining: offering.remaining },
  );
}

/** Atomically reserve `quantity` units. Returns the updated offering row or undefined if it could not be reserved. */
async function reserve(tx: Tx, offeringId: number, quantity: number) {
  const [row] = await tx
    .update(offerings)
    .set({ bookedCount: sql`${offerings.bookedCount} + ${quantity}` })
    .where(
      and(
        eq(offerings.id, offeringId),
        eq(offerings.isActive, true),
        gt(offerings.startAt, sql`now()`),
        sql`${offerings.bookedCount} + ${quantity} <= ${offerings.capacity}`,
      ),
    )
    .returning();
  return row;
}

/** Give back `quantity` units. Never lets booked_count go negative. */
async function release(tx: Tx, offeringId: number, quantity: number) {
  const [row] = await tx
    .update(offerings)
    .set({ bookedCount: sql`${offerings.bookedCount} - ${quantity}` })
    .where(and(eq(offerings.id, offeringId), gte(offerings.bookedCount, quantity)))
    .returning();
  if (!row) throw new AppError(500, 'Availability counter is inconsistent', 'INCONSISTENT');
  return row;
}

async function recordPayment(
  tx: Tx,
  bookingId: number,
  type: 'charge' | 'refund',
  status: 'success' | 'failed',
  amountPaise: number,
  description: string,
) {
  const [p] = await tx
    .insert(payments)
    .values({ bookingId, type, status, amountPaise, description, transactionRef: transactionReference() })
    .returning();
  return p;
}

/**
 * Lock a booking row for the rest of the transaction and verify the caller owns it.
 * userId = null means an admin is acting, so the ownership check is skipped.
 */
async function lockOwnedBooking(tx: Tx, bookingId: number, userId: number | null) {
  const [booking] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for('update');
  if (!booking) throw new AppError(404, 'Booking not found', 'NOT_FOUND');
  if (userId !== null && booking.userId !== userId) {
    throw new AppError(403, 'You do not have permission to access this booking', 'FORBIDDEN');
  }
  return booking;
}

// ---------------------------------------------------------------------------
// Checkout
// ---------------------------------------------------------------------------

export async function checkout(userId: number, offeringId: number, quantity: number, outcome: SimulatedOutcome) {
  return db.transaction(async (tx) => {
    const offering = await findOfferingById(offeringId, tx);
    if (!offering) throw new AppError(404, 'Offering not found', 'NOT_FOUND');
    if (!offering.parentActive) throw availabilityError(offering, quantity);

    const price = computePrice(offering.pricePaise, quantity);

    if (outcome === 'failure') {
      // Check availability first so the customer gets "sold out" rather than a confusing payment failure,
      // but DO NOT reserve anything: a failed payment must never consume availability.
      if (!offering.bookable || offering.remaining < quantity) throw availabilityError(offering, quantity);
      const [failed] = await tx
        .insert(bookings)
        .values({ reference: bookingReference(), userId, offeringId, ...price, status: 'payment_failed' })
        .returning();
      const payment = await recordPayment(tx, failed.id, 'charge', 'failed', price.totalPaise, 'Initial booking (payment declined)');
      return { ok: false as const, booking: failed, payment };
    }

    const reserved = await reserve(tx, offeringId, quantity);
    if (!reserved) {
      // Re-read the latest numbers to explain exactly why
      const latest = (await findOfferingById(offeringId, tx))!;
      throw availabilityError(latest, quantity);
    }
    // Use the price from the locked row in case an admin changed it a moment ago
    const finalPrice = computePrice(reserved.pricePaise, quantity);
    const [booking] = await tx
      .insert(bookings)
      .values({ reference: bookingReference(), userId, offeringId, ...finalPrice, status: 'confirmed' })
      .returning();
    const payment = await recordPayment(tx, booking.id, 'charge', 'success', finalPrice.totalPaise, 'Initial booking');
    return { ok: true as const, booking, payment };
  });
}

// ---------------------------------------------------------------------------
// Change quantity
// ---------------------------------------------------------------------------

export async function changeQuantity(userId: number, bookingId: number, newQuantity: number, outcome: SimulatedOutcome) {
  return db.transaction(async (tx) => {
    const booking = await lockOwnedBooking(tx, bookingId, userId);
    if (booking.status !== 'confirmed') {
      throw new AppError(409, `Only confirmed bookings can be changed (this one is ${booking.status.replace('_', ' ')}).`, 'INVALID_STATE');
    }
    const offering = (await findOfferingById(booking.offeringId, tx))!;
    if (offering.hasStarted) {
      throw new AppError(409, 'This trip has already started, so the booking can no longer be changed.', 'OFFERING_STARTED');
    }
    if (booking.tripPhaseOverride === 'completed') {
      throw new AppError(409, 'This trip is marked as completed, so the booking can no longer be changed.', 'TRIP_COMPLETED');
    }
    const oldQuantity = booking.quantity;
    if (newQuantity === oldQuantity) {
      throw new AppError(400, `The booking already has quantity ${oldQuantity}.`, 'NO_CHANGE');
    }

    // Changes are priced at the original unit price locked in at booking time
    const newPrice = computePrice(booking.unitPricePaise, newQuantity);
    const difference = newPrice.totalPaise - booking.totalPaise;
    const description = `Quantity ${oldQuantity} → ${newQuantity}`;

    if (newQuantity > oldQuantity) {
      const extra = newQuantity - oldQuantity;
      if (outcome === 'failure') {
        if (!offering.bookable || offering.remaining < extra) throw availabilityError(offering, extra);
        const payment = await recordPayment(tx, booking.id, 'charge', 'failed', difference, `${description} (payment declined)`);
        return { ok: false as const, booking, payment };
      }
      const reserved = await reserve(tx, booking.offeringId, extra);
      if (!reserved) {
        const latest = (await findOfferingById(booking.offeringId, tx))!;
        throw availabilityError(latest, extra);
      }
      const [updated] = await tx
        .update(bookings)
        .set({ quantity: newQuantity, subtotalPaise: newPrice.subtotalPaise, taxPaise: newPrice.taxPaise, totalPaise: newPrice.totalPaise, updatedAt: new Date() })
        .where(eq(bookings.id, booking.id))
        .returning();
      const payment = await recordPayment(tx, booking.id, 'charge', 'success', difference, description);
      return { ok: true as const, booking: updated, payment };
    }

    // Decrease: release units and refund the difference
    await release(tx, booking.offeringId, oldQuantity - newQuantity);
    const [updated] = await tx
      .update(bookings)
      .set({ quantity: newQuantity, subtotalPaise: newPrice.subtotalPaise, taxPaise: newPrice.taxPaise, totalPaise: newPrice.totalPaise, updatedAt: new Date() })
      .where(eq(bookings.id, booking.id))
      .returning();
    const payment = await recordPayment(tx, booking.id, 'refund', 'success', -difference, description);
    return { ok: true as const, booking: updated, payment };
  });
}

// ---------------------------------------------------------------------------
// Cancel
// ---------------------------------------------------------------------------

/** userId = the customer cancelling their own booking, or null when an admin cancels on their behalf. */
export async function cancelBooking(userId: number | null, bookingId: number) {
  return db.transaction(async (tx) => {
    // FOR UPDATE: a second concurrent cancel waits here, then sees status = 'cancelled'
    const booking = await lockOwnedBooking(tx, bookingId, userId);
    if (booking.status === 'cancelled') {
      throw new AppError(409, 'This booking is already cancelled. No further refund is due.', 'ALREADY_CANCELLED');
    }
    if (booking.status !== 'confirmed') {
      throw new AppError(409, 'Only confirmed bookings can be cancelled.', 'INVALID_STATE');
    }
    const offering = (await findOfferingById(booking.offeringId, tx))!;
    if (offering.hasStarted) {
      throw new AppError(409, 'This trip has already started, so it can no longer be cancelled.', 'OFFERING_STARTED');
    }
    if (booking.tripPhaseOverride === 'completed') {
      throw new AppError(409, 'This trip is marked as completed, so it can no longer be cancelled.', 'TRIP_COMPLETED');
    }

    // Conditional update = second guard against double cancellation
    const [cancelled] = await tx
      .update(bookings)
      .set({ status: 'cancelled', cancelledAt: new Date(), updatedAt: new Date() })
      .where(and(eq(bookings.id, booking.id), eq(bookings.status, 'confirmed')))
      .returning();
    if (!cancelled) throw new AppError(409, 'This booking is already cancelled.', 'ALREADY_CANCELLED');

    await release(tx, booking.offeringId, booking.quantity);

    // Refund exactly what was actually paid (successful charges minus earlier refunds)
    const [{ net }] = await tx
      .select({
        net: sql<number>`coalesce(sum(case when ${payments.type} = 'charge' then ${payments.amountPaise} else -${payments.amountPaise} end), 0)::int`,
      })
      .from(payments)
      .where(and(eq(payments.bookingId, booking.id), eq(payments.status, 'success')));
    const payment = net > 0 ? await recordPayment(tx, booking.id, 'refund', 'success', net, userId === null ? 'Cancellation refund (cancelled by TravelVista admin)' : 'Cancellation refund') : undefined;
    return { booking: cancelled, payment, refundPaise: net > 0 ? net : 0 };
  });
}

// ---------------------------------------------------------------------------
// Reading bookings
// ---------------------------------------------------------------------------

/** Display status shown to the customer, derived from stored status + dates. */
type PhaseOverride = 'upcoming' | 'completed' | null;

/**
 * Trip phase of a confirmed booking. Normally worked out from the travel dates;
 * an admin can override it to 'upcoming' or 'completed' (bookings.trip_phase_override).
 */
export function tripPhase(offering: OfferingDto, override: PhaseOverride): 'upcoming' | 'in_progress' | 'completed' {
  if (override) return override;
  if (offering.hasEnded) return 'completed';
  if (offering.hasStarted) return 'in_progress';
  return 'upcoming';
}

/** Display status shown to customers and admins. */
export function displayStatus(status: string, offering: OfferingDto, override: PhaseOverride = null) {
  if (status === 'cancelled') return 'Cancelled';
  if (status === 'payment_failed') return 'Payment failed';
  return { upcoming: 'Upcoming', in_progress: 'In progress', completed: 'Completed' }[tripPhase(offering, override)];
}

/** Customers may change or cancel only confirmed trips that have not started and are not marked completed. */
export const canCustomerModify = (status: string, offering: OfferingDto, override: PhaseOverride) =>
  status === 'confirmed' && !offering.hasStarted && override !== 'completed';

/** SQL version of tripPhase for filters and counts (b = bookings, o = offerings). */
export const phaseSql = {
  upcoming: sql`(${bookings.tripPhaseOverride} = 'upcoming' or (${bookings.tripPhaseOverride} is null and o.start_at > now()))`,
  in_progress: sql`(${bookings.tripPhaseOverride} is null and o.start_at <= now() and o.end_at > now())`,
  completed: sql`(${bookings.tripPhaseOverride} = 'completed' or (${bookings.tripPhaseOverride} is null and o.end_at <= now()))`,
};

/** Admin: force a confirmed booking's phase, or 'auto' to follow the travel dates again. */
export async function setTripPhase(bookingId: number, phase: 'upcoming' | 'completed' | 'auto') {
  const [row] = await db.select().from(bookings).where(eq(bookings.id, bookingId));
  if (!row) throw new AppError(404, 'Booking not found', 'NOT_FOUND');
  if (row.status !== 'confirmed') throw new AppError(409, 'Only confirmed bookings have a trip status to change', 'INVALID_STATE');
  const [updated] = await db
    .update(bookings)
    .set({ tripPhaseOverride: phase === 'auto' ? null : phase, updatedAt: new Date() })
    .where(eq(bookings.id, bookingId))
    .returning();
  return updated;
}

export async function bookingsWithDetails(where: SQL | undefined) {
  const rows = await db.select().from(bookings).where(where).orderBy(desc(bookings.createdAt));
  if (rows.length === 0) return [];
  const ids = rows.map((b) => b.id);
  const pays = await db.select().from(payments).where(inArray(payments.bookingId, ids)).orderBy(payments.createdAt);
  const offeringCache = new Map<number, OfferingDto>();
  for (const id of new Set(rows.map((r) => r.offeringId))) {
    const o = await findOfferingById(id);
    if (o) offeringCache.set(id, o);
  }
  return rows.map((b) => {
    const offering = offeringCache.get(b.offeringId)!;
    return {
      ...b,
      displayStatus: displayStatus(b.status, offering, b.tripPhaseOverride),
      tripPhase: b.status === 'confirmed' ? tripPhase(offering, b.tripPhaseOverride) : null,
      canModify: canCustomerModify(b.status, offering, b.tripPhaseOverride),
      offering,
      payments: pays.filter((p) => p.bookingId === b.id),
    };
  });
}
