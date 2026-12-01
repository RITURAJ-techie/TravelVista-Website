/** Reviews (customers who completed a tour) and the public contact form. */
import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.js';
import { bookings, enquiries, reviews } from '../db/schema.js';
import { AppError } from '../lib/errors.js';
import { email } from '../lib/validation.js';
import { optionalAuth, requireAuth, requireCustomer } from '../middleware/auth.js';
import { findOfferingById } from '../services/offeringQuery.js';
import { tripPhase } from '../services/bookingService.js';

export const communityRouter = Router();

const ReviewSchema = z
  .object({
    bookingId: z.coerce.number().int().positive(),
    rating: z.coerce.number().int().min(1, 'Rating must be 1-5').max(5, 'Rating must be 1-5'),
    comment: z.string().trim().min(5, 'Please write at least 5 characters').max(1000),
  })
  .strict();

communityRouter.post('/reviews', requireAuth, requireCustomer, async (req, res) => {
  const body = ReviewSchema.parse(req.body);
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, body.bookingId));
  if (!booking) throw new AppError(404, 'Booking not found', 'NOT_FOUND');
  if (booking.userId !== req.user!.id) throw new AppError(403, 'You can only review your own bookings', 'FORBIDDEN');
  const offering = (await findOfferingById(booking.offeringId))!;
  if (offering.type !== 'tour' || !offering.tour) throw new AppError(400, 'Only tour packages can be reviewed', 'NOT_A_TOUR');
  if (booking.status !== 'confirmed' || tripPhase(offering, booking.tripPhaseOverride) !== 'completed') {
    throw new AppError(409, 'You can review a tour only after you have completed it', 'NOT_COMPLETED');
  }
  try {
    const [review] = await db
      .insert(reviews)
      .values({ userId: req.user!.id, tourPackageId: offering.tour.id, bookingId: booking.id, rating: body.rating, comment: body.comment })
      .returning();
    res.status(201).json({ review });
  } catch (e) {
    const code = (e as { code?: string; cause?: { code?: string } }).code ?? (e as { cause?: { code?: string } }).cause?.code;
    if (code === '23505') throw new AppError(409, 'You have already reviewed this tour package', 'ALREADY_REVIEWED');
    throw e;
  }
});

communityRouter.get('/reviews/mine', requireAuth, async (req, res) => {
  const rows = await db.select().from(reviews).where(eq(reviews.userId, req.user!.id));
  res.json({ reviews: rows });
});

const EnquirySchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email,
    subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(150),
    message: z.string().trim().min(10, 'Message must be at least 10 characters').max(2000),
  })
  .strict();

communityRouter.post('/enquiries', optionalAuth, async (req, res) => {
  const body = EnquirySchema.parse(req.body);
  const [enquiry] = await db
    .insert(enquiries)
    .values({ ...body, userId: req.user?.id ?? null })
    .returning({ id: enquiries.id, createdAt: enquiries.createdAt });
  res.status(201).json({ enquiry });
});
