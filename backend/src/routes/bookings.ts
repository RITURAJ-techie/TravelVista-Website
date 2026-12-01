/** Customer-only booking operations. Every route checks the logged-in user owns the booking. */
import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.js';
import { bookings, payments } from '../db/schema.js';
import { AppError } from '../lib/errors.js';
import { idParam } from '../lib/validation.js';
import { requireAuth, requireCustomer } from '../middleware/auth.js';
import { bookingsWithDetails, cancelBooking, changeQuantity, checkout, MAX_QUANTITY, resolveFareClass } from '../services/bookingService.js';
import { computePrice, TAX_PERCENT } from '../lib/pricing.js';
import { findOfferingById } from '../services/offeringQuery.js';

export const bookingsRouter = Router();
bookingsRouter.use(requireAuth, requireCustomer);

const quantity = z.coerce.number().int().min(1, 'Quantity must be at least 1').max(MAX_QUANTITY, `You can book at most ${MAX_QUANTITY} at a time`);
// Simulated payment: the customer chooses the outcome. No card/UPI details are ever collected.
const simulatePayment = z.enum(['success', 'failure']).default('success');
// Travel class code, e.g. SL, 3A, 1A, UR, ECONOMY, BUSINESS, AC_SLEEPER. Optional when the offering has one class.
const fareClass = z.string().trim().toUpperCase().max(20).optional();

/** Price preview for the checkout page. The server is the single source of truth for totals. */
bookingsRouter.get('/quote', async (req, res) => {
  const q = z.object({ offeringId: z.coerce.number().int().positive(), fareClass, quantity }).parse(req.query);
  const offering = await findOfferingById(q.offeringId);
  if (!offering) throw new AppError(404, 'Offering not found', 'NOT_FOUND');
  const fc = resolveFareClass(offering, q.fareClass);
  res.json({ offering, fareClass: fc, price: computePrice(fc.pricePaise, q.quantity), taxPercent: TAX_PERCENT });
});

bookingsRouter.get('/', async (req, res) => {
  res.json({ bookings: await bookingsWithDetails(eq(bookings.userId, req.user!.id)) });
});

bookingsRouter.get('/payments', async (req, res) => {
  const rows = await db
    .select({ payment: payments, reference: bookings.reference })
    .from(payments)
    .innerJoin(bookings, eq(bookings.id, payments.bookingId))
    .where(eq(bookings.userId, req.user!.id))
    .orderBy(desc(payments.createdAt), desc(payments.id));
  res.json({ payments: rows.map((r) => ({ ...r.payment, bookingReference: r.reference })) });
});

bookingsRouter.get('/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const [row] = await db.select({ userId: bookings.userId }).from(bookings).where(eq(bookings.id, id));
  if (!row) throw new AppError(404, 'Booking not found', 'NOT_FOUND');
  if (row.userId !== req.user!.id) throw new AppError(403, 'You do not have permission to access this booking', 'FORBIDDEN');
  const [booking] = await bookingsWithDetails(and(eq(bookings.id, id)));
  res.json({ booking });
});

const CheckoutSchema = z.object({ offeringId: z.coerce.number().int().positive(), fareClass, quantity, simulatePayment }).strict();

bookingsRouter.post('/', async (req, res) => {
  const body = CheckoutSchema.parse(req.body);
  const result = await checkout(req.user!.id, body.offeringId, body.fareClass, body.quantity, body.simulatePayment);
  if (!result.ok) {
    res.status(402).json({
      error: { code: 'PAYMENT_FAILED', message: 'The simulated payment was declined. No booking was confirmed and nothing was charged.' },
      booking: result.booking,
      payment: result.payment,
    });
    return;
  }
  res.status(201).json({ booking: result.booking, payment: result.payment });
});

const ChangeSchema = z.object({ quantity, simulatePayment }).strict();

bookingsRouter.patch('/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const body = ChangeSchema.parse(req.body);
  const result = await changeQuantity(req.user!.id, id, body.quantity, body.simulatePayment);
  if (!result.ok) {
    res.status(402).json({
      error: { code: 'PAYMENT_FAILED', message: 'The simulated payment for the extra quantity was declined. Your booking is unchanged.' },
      booking: result.booking,
      payment: result.payment,
    });
    return;
  }
  res.json({ booking: result.booking, payment: result.payment });
});

bookingsRouter.post('/:id/cancel', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const result = await cancelBooking(req.user!.id, id);
  res.json(result);
});
