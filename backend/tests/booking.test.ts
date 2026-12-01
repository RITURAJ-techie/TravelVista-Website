/**
 * Integration tests: real Express app + real PostgreSQL (travelvista_test database).
 * Run with: npm test
 */
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { and, eq } from 'drizzle-orm';
import { db, pool } from '../src/db/index.js';
import { bookings, payments } from '../src/db/schema.js';
import { adminToken, app, auth, createTourOffering, offeringRow, registerCustomer } from './helpers.js';

afterAll(async () => {
  await pool.end();
});

describe('auth & permissions', () => {
  it('public registration always creates a customer and rejects a role field', async () => {
    const ok = await registerCustomer();
    expect(ok.user.role).toBe('customer');
    const sneaky = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Mallory', email: 'mallory@example.com', password: 'password123', role: 'admin' });
    expect(sneaky.status).toBe(400);
  });

  it('validates input and hashes passwords', async () => {
    const bad = await request(app).post('/api/auth/register').send({ name: 'A', email: 'not-an-email', password: 'short' });
    expect(bad.status).toBe(400);
    const { email } = await registerCustomer();
    const [row] = (await db.execute(`select password_hash from users where email = '${email}'`)).rows as { password_hash: string }[];
    expect(row.password_hash).not.toContain('password123');
    expect(row.password_hash.startsWith('$2')).toBe(true);
  });

  it('requires login to book and blocks customers from admin routes', async () => {
    const { offering } = await createTourOffering();
    expect((await request(app).post('/api/bookings').send({ offeringId: offering.id, quantity: 1 })).status).toBe(401);
    const c = await registerCustomer();
    expect((await request(app).get('/api/admin/stats').set(auth(c.token))).status).toBe(403);
    const adminTok = await adminToken();
    expect((await request(app).get('/api/admin/stats').set(auth(adminTok))).status).toBe(200);
  });
});

describe('checkout', () => {
  it('successful checkout reserves availability and saves booking + payment together', async () => {
    const { offering } = await createTourOffering({ capacity: 5, pricePaise: 1_000_000 });
    const c = await registerCustomer();
    const res = await request(app)
      .post('/api/bookings')
      .set(auth(c.token))
      .send({ offeringId: offering.id, quantity: 2, simulatePayment: 'success' });
    expect(res.status).toBe(201);
    expect(res.body.booking.status).toBe('confirmed');
    expect(res.body.booking.reference).toMatch(/^TV-[A-Z0-9]{8}$/);
    // Server-side totals: 2 x ₹10,000 + 5% GST
    expect(res.body.booking.subtotalPaise).toBe(2_000_000);
    expect(res.body.booking.taxPaise).toBe(100_000);
    expect(res.body.booking.totalPaise).toBe(2_100_000);
    expect(res.body.payment).toMatchObject({ type: 'charge', status: 'success', amountPaise: 2_100_000 });
    expect((await offeringRow(offering.id)).booked_count).toBe(2);
  });

  it('failed payment does not consume availability or create a confirmed booking', async () => {
    const { offering } = await createTourOffering({ capacity: 3 });
    const c = await registerCustomer();
    const res = await request(app)
      .post('/api/bookings')
      .set(auth(c.token))
      .send({ offeringId: offering.id, quantity: 2, simulatePayment: 'failure' });
    expect(res.status).toBe(402);
    expect(res.body.error.code).toBe('PAYMENT_FAILED');
    expect((await offeringRow(offering.id)).booked_count).toBe(0);
    const rows = await db.select().from(bookings).where(eq(bookings.offeringId, offering.id));
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe('payment_failed');
    const pays = await db.select().from(payments).where(eq(payments.bookingId, rows[0].id));
    expect(pays).toHaveLength(1);
    expect(pays[0].status).toBe('failed');
  });

  it('rejects quantity above remaining and sold-out offerings with clear messages', async () => {
    const { offering } = await createTourOffering({ capacity: 2 });
    const c = await registerCustomer();
    const tooMany = await request(app).post('/api/bookings').set(auth(c.token)).send({ offeringId: offering.id, quantity: 3 });
    expect(tooMany.status).toBe(409);
    expect(tooMany.body.error.message).toMatch(/Only 2/);
    await request(app).post('/api/bookings').set(auth(c.token)).send({ offeringId: offering.id, quantity: 2 }).expect(201);
    const soldOut = await request(app).post('/api/bookings').set(auth(c.token)).send({ offeringId: offering.id, quantity: 1 });
    expect(soldOut.status).toBe(409);
    expect(soldOut.body.error.code).toBe('SOLD_OUT');
    expect(soldOut.body.error.message).toMatch(/sold out/i);
  });

  it('simultaneous attempts for the last spot: exactly one succeeds', async () => {
    const { offering } = await createTourOffering({ capacity: 1 });
    const customers = await Promise.all(Array.from({ length: 8 }, (_, i) => registerCustomer(`Racer ${i}`)));
    const results = await Promise.all(
      customers.map((c) =>
        request(app).post('/api/bookings').set(auth(c.token)).send({ offeringId: offering.id, quantity: 1, simulatePayment: 'success' }),
      ),
    );
    const statuses = results.map((r) => r.status).sort();
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(7);
    expect((await offeringRow(offering.id)).booked_count).toBe(1);
    const confirmed = await db.select().from(bookings).where(and(eq(bookings.offeringId, offering.id), eq(bookings.status, 'confirmed')));
    expect(confirmed).toHaveLength(1);
  });
});

describe('changing and cancelling bookings', () => {
  it('quantity increase charges the difference and decrease refunds it', async () => {
    const { offering } = await createTourOffering({ capacity: 5, pricePaise: 500_000 });
    const c = await registerCustomer();
    const created = await request(app).post('/api/bookings').set(auth(c.token)).send({ offeringId: offering.id, quantity: 1 });
    const id = created.body.booking.id;

    const up = await request(app).patch(`/api/bookings/${id}`).set(auth(c.token)).send({ quantity: 3 });
    expect(up.status).toBe(200);
    expect(up.body.booking.quantity).toBe(3);
    expect(up.body.booking.totalPaise).toBe(1_575_000);
    expect(up.body.payment).toMatchObject({ type: 'charge', amountPaise: 1_050_000 });
    expect((await offeringRow(offering.id)).booked_count).toBe(3);

    const down = await request(app).patch(`/api/bookings/${id}`).set(auth(c.token)).send({ quantity: 2 });
    expect(down.status).toBe(200);
    expect(down.body.payment).toMatchObject({ type: 'refund', amountPaise: 525_000 });
    expect((await offeringRow(offering.id)).booked_count).toBe(2);

    const tooMany = await request(app).patch(`/api/bookings/${id}`).set(auth(c.token)).send({ quantity: 6 });
    expect(tooMany.status).toBe(409);

    // Failed payment on an increase leaves everything unchanged
    const failed = await request(app).patch(`/api/bookings/${id}`).set(auth(c.token)).send({ quantity: 4, simulatePayment: 'failure' });
    expect(failed.status).toBe(402);
    expect((await offeringRow(offering.id)).booked_count).toBe(2);
  });

  it('cancellation restores availability and refunds exactly once (sequential and concurrent)', async () => {
    const { offering } = await createTourOffering({ capacity: 4, pricePaise: 200_000 });
    const c = await registerCustomer();
    const created = await request(app).post('/api/bookings').set(auth(c.token)).send({ offeringId: offering.id, quantity: 3 });
    const id = created.body.booking.id;
    expect((await offeringRow(offering.id)).booked_count).toBe(3);

    // Fire three cancels at the same time
    const results = await Promise.all([1, 2, 3].map(() => request(app).post(`/api/bookings/${id}/cancel`).set(auth(c.token))));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(2);

    // And once more afterwards
    const again = await request(app).post(`/api/bookings/${id}/cancel`).set(auth(c.token));
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('ALREADY_CANCELLED');

    expect((await offeringRow(offering.id)).booked_count).toBe(0);
    const refunds = await db.select().from(payments).where(and(eq(payments.bookingId, id), eq(payments.type, 'refund')));
    expect(refunds).toHaveLength(1);
    expect(refunds[0].amountPaise).toBe(created.body.booking.totalPaise);

    const changeAfterCancel = await request(app).patch(`/api/bookings/${id}`).set(auth(c.token)).send({ quantity: 1 });
    expect(changeAfterCancel.status).toBe(409);
  });

  it('rejects changes and cancellation after the offering has started', async () => {
    const { offering } = await createTourOffering({ capacity: 5, startInDays: 10 });
    const c = await registerCustomer();
    const created = await request(app).post('/api/bookings').set(auth(c.token)).send({ offeringId: offering.id, quantity: 1 });
    const id = created.body.booking.id;
    // Move the departure into the past (simulates time passing)
    await db.execute(`update offerings set start_at = now() - interval '1 day' where id = ${offering.id}`);
    const change = await request(app).patch(`/api/bookings/${id}`).set(auth(c.token)).send({ quantity: 2 });
    expect(change.status).toBe(409);
    expect(change.body.error.code).toBe('OFFERING_STARTED');
    const cancel = await request(app).post(`/api/bookings/${id}/cancel`).set(auth(c.token));
    expect(cancel.status).toBe(409);
  });

  it("denies one customer access to another customer's booking", async () => {
    const { offering } = await createTourOffering();
    const owner = await registerCustomer('Owner');
    const intruder = await registerCustomer('Intruder');
    const created = await request(app).post('/api/bookings').set(auth(owner.token)).send({ offeringId: offering.id, quantity: 1 });
    const id = created.body.booking.id;

    expect((await request(app).get(`/api/bookings/${id}`).set(auth(intruder.token))).status).toBe(403);
    expect((await request(app).patch(`/api/bookings/${id}`).set(auth(intruder.token)).send({ quantity: 2 })).status).toBe(403);
    expect((await request(app).post(`/api/bookings/${id}/cancel`).set(auth(intruder.token))).status).toBe(403);
    const list = await request(app).get('/api/bookings').set(auth(intruder.token));
    expect(list.body.bookings.find((b: { id: number }) => b.id === id)).toBeUndefined();
    // Owner's booking is untouched
    expect((await request(app).get(`/api/bookings/${id}`).set(auth(owner.token))).body.booking.status).toBe('confirmed');
  });
});

describe('admin rules', () => {
  it('rejects capacity below the quantity already booked, and deactivation keeps history', async () => {
    const { offering } = await createTourOffering({ capacity: 5 });
    const c = await registerCustomer();
    await request(app).post('/api/bookings').set(auth(c.token)).send({ offeringId: offering.id, quantity: 3 }).expect(201);
    const adminTok = await adminToken();
    const tooLow = await request(app).patch(`/api/admin/offerings/${offering.id}`).set(auth(adminTok)).send({ capacity: 2 });
    expect(tooLow.status).toBe(409);
    expect(tooLow.body.error.code).toBe('CAPACITY_BELOW_BOOKED');
    const ok = await request(app).patch(`/api/admin/offerings/${offering.id}`).set(auth(adminTok)).send({ capacity: 3, pricePaise: 1_234_500 });
    expect(ok.status).toBe(200);
    expect(ok.body.offering.remaining).toBe(0);

    const off = await request(app).patch(`/api/admin/offerings/${offering.id}`).set(auth(adminTok)).send({ isActive: false });
    expect(off.status).toBe(200);
    const mine = await request(app).get('/api/bookings').set(auth(c.token));
    expect(mine.body.bookings).toHaveLength(1);
    expect(mine.body.bookings[0].unitPricePaise).toBe(1_000_000); // price at booking time is preserved
  });

  it('dashboard revenue equals charges minus refunds', async () => {
    const adminTok = await adminToken();
    const stats = await request(app).get('/api/admin/stats').set(auth(adminTok));
    const sums = (await db.execute(`select
        coalesce(sum(amount_paise) filter (where type='charge' and status='success'),0)::int as c,
        coalesce(sum(amount_paise) filter (where type='refund' and status='success'),0)::int as r from payments`)).rows[0] as { c: number; r: number };
    expect(stats.body.netRevenuePaise).toBe(sums.c - sums.r);
  });
});

describe('reviews & enquiries', () => {
  it('allows one review per customer per completed tour', async () => {
    const { offering } = await createTourOffering({ capacity: 5 });
    const c = await registerCustomer();
    const created = await request(app).post('/api/bookings').set(auth(c.token)).send({ offeringId: offering.id, quantity: 1 });
    const id = created.body.booking.id;
    const early = await request(app).post('/api/reviews').set(auth(c.token)).send({ bookingId: id, rating: 5, comment: 'Lovely trip!' });
    expect(early.status).toBe(409);
    await db.execute(`update offerings set start_at = now() - interval '5 days', end_at = now() - interval '2 days' where id = ${offering.id}`);
    const first = await request(app).post('/api/reviews').set(auth(c.token)).send({ bookingId: id, rating: 5, comment: 'Lovely trip!' });
    expect(first.status).toBe(201);
    const second = await request(app).post('/api/reviews').set(auth(c.token)).send({ bookingId: id, rating: 4, comment: 'Second try' });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('ALREADY_REVIEWED');
  });

  it('saves contact enquiries', async () => {
    const res = await request(app)
      .post('/api/enquiries')
      .send({ name: 'Asha', email: 'asha@example.com', subject: 'Group booking', message: 'Do you offer discounts for 12 people?' });
    expect(res.status).toBe(201);
    const bad = await request(app).post('/api/enquiries').send({ name: 'A', email: 'x', subject: '', message: '' });
    expect(bad.status).toBe(400);
  });
});
