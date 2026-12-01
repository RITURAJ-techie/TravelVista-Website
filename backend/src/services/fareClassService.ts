/**
 * Fare classes = per-class inventory of an offering (Sleeper / 3A / Economy / AC Sleeper / Standard ...).
 *
 * offerings.capacity, offerings.booked_count and offerings.price_paise are kept equal to
 * SUM(capacity), SUM(booked_count) and MIN(price) of the offering's classes. Every write that
 * changes a class calls syncOfferingTotals (or adjusts booked_count by the same amount) in the
 * same transaction, so listings, filters and the admin dashboard keep working on the offering row.
 */
import { asc, eq, inArray, sql } from 'drizzle-orm';
import { db, type Tx } from '../db/index.js';
import { fareClasses, offerings } from '../db/schema.js';
import { classOrder, fareClassDef, type Mode } from '../lib/fareClasses.js';

export interface FareClassDto {
  id: number;
  code: string;
  label: string;
  short: string;
  note?: string;
  pricePaise: number;
  capacity: number;
  bookedCount: number;
  remaining: number;
}

export function toFareClassDto(mode: Mode, c: typeof fareClasses.$inferSelect): FareClassDto {
  const def = fareClassDef(mode, c.code);
  return {
    id: c.id,
    code: c.code,
    label: c.label,
    short: def?.short ?? c.code,
    note: def?.note,
    pricePaise: c.pricePaise,
    capacity: c.capacity,
    bookedCount: c.bookedCount,
    remaining: c.capacity - c.bookedCount,
  };
}

/** Classes for many offerings at once, each list sorted in catalog order (UR, SL, 3A ... / Economy ... First). */
export async function classesForOfferings(items: { id: number; type: Mode }[], conn: typeof db | Tx = db) {
  const map = new Map<number, FareClassDto[]>();
  if (items.length === 0) return map;
  const typeOf = new Map(items.map((i) => [i.id, i.type]));
  const rows = await conn
    .select()
    .from(fareClasses)
    .where(inArray(fareClasses.offeringId, items.map((i) => i.id)))
    .orderBy(asc(fareClasses.id));
  for (const r of rows) {
    const mode = typeOf.get(r.offeringId)!;
    map.set(r.offeringId, [...(map.get(r.offeringId) ?? []), toFareClassDto(mode, r)]);
  }
  for (const [id, list] of map) {
    const mode = typeOf.get(id)!;
    list.sort((a, b) => classOrder(mode, a.code) - classOrder(mode, b.code));
  }
  return map;
}

/** Recompute offering totals and "from" price from its classes. */
export async function syncOfferingTotals(tx: Tx, offeringId: number) {
  await tx
    .update(offerings)
    .set({
      capacity: sql`(select coalesce(sum(capacity), 0) from fare_classes where offering_id = ${offeringId})`,
      bookedCount: sql`(select coalesce(sum(booked_count), 0) from fare_classes where offering_id = ${offeringId})`,
      pricePaise: sql`coalesce((select min(price_paise) from fare_classes where offering_id = ${offeringId}), ${offerings.pricePaise})`,
    })
    .where(eq(offerings.id, offeringId));
}

export interface ClassPlan {
  code: string;
  pricePaise: number;
  capacity: number;
}

/** Add the given classes to an offering if they are not there yet (never changes existing classes), then sync totals. */
export async function ensureFareClasses(tx: Tx, offeringId: number, mode: Mode, plan: ClassPlan[]) {
  for (const p of plan) {
    const def = fareClassDef(mode, p.code);
    if (!def) throw new Error(`Unknown ${mode} class ${p.code}`);
    await tx
      .insert(fareClasses)
      .values({ offeringId, code: p.code, label: def.label, pricePaise: p.pricePaise, capacity: p.capacity })
      .onConflictDoNothing();
  }
  await syncOfferingTotals(tx, offeringId);
}
