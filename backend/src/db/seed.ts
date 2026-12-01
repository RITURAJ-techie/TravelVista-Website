/**
 * Demo data. SAFE TO RE-RUN:
 *  - users, destinations, transport routes and tour packages are inserted with
 *    ON CONFLICT DO NOTHING on their natural unique keys (email, slug, mode + service number, tour title...)
 *  - dated offerings are only created for a catalog item that has NO offerings yet,
 *    so re-running never duplicates them (even on a different day)
 *  - nothing is ever deleted, so existing bookings and payments are preserved
 *
 * Run with:  npm run db:seed
 */
import bcrypt from 'bcryptjs';
import { readFileSync } from 'node:fs';
import { and, count, eq, isNull, sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { db, pool, type Tx } from './index.js';
import { bookings, destinations, fareClasses, offerings, payments, tourPackages, transportRoutes, users, type TransportMode } from './schema.js';
import { derivePricePaise, fareClassDef, type Mode } from '../lib/fareClasses.js';
import { ensureFareClasses } from '../services/fareClassService.js';
import { computePrice } from '../lib/pricing.js';


/** A date N days from today at a given IST clock time */
function day(offset: number, time = '10:00'): Date {
  const today = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10); // today's date in IST
  const d = new Date(`${today}T${time}:00+05:30`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d;
}
const rupees = (r: number) => r * 100;

/** Real trains extracted from the DataMeet Indian Railways dataset by `npm run data:trains`. */
const TRAIN_DATA = JSON.parse(readFileSync(new URL('./data/trains.json', import.meta.url), 'utf8')) as {
  source: string;
  trains: { number: string; name: string; from: string; fromStation: string; to: string; slug: string; departure: string; minutes: number; cls: string; farePaise: number; capacity: number; classes: string[]; baseClass: string }[];
};
const TRAIN_SOURCE_NOTE = 'Timetable: DataMeet Indian Railways open data (CC0, c. 2016). Fare is an estimate.';
const GANGA_AARTI_INSTAGRAM = 'https://www.instagram.com/p/DW6-ClwkllI/';

const DEMO_USERS = [
  { name: 'TravelVista Admin', email: 'admin@travelvista.local', password: 'Admin@123', role: 'admin' as const, phone: '+91 98000 00001' },
  { name: 'Priya Sharma', email: 'priya@travelvista.local', password: 'Customer@123', role: 'customer' as const, phone: '+91 98000 00002' },
  { name: 'Rahul Verma', email: 'rahul@travelvista.local', password: 'Customer@123', role: 'customer' as const, phone: '+91 98000 00003' },
];

/** Destination photos (Unsplash); Varanasi uses the photo bundled in frontend/public/places */
const img = (id: string, w = 1200) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;

const DESTINATIONS = [
  { slug: 'goa', name: 'Goa', state: 'Goa', featured: true, imageUrl: img('photo-1512343879784-a960bf40e7f2'),
    description: 'Golden beaches, Portuguese-era churches, spice plantations and lively night markets on India\'s west coast.' },
  { slug: 'jaipur', name: 'Jaipur', state: 'Rajasthan', featured: true, imageUrl: img('photo-1477587458883-47145ed94245'),
    description: 'The Pink City: Amber Fort, Hawa Mahal, colourful bazaars and royal Rajput heritage.' },
  { slug: 'manali', name: 'Manali', state: 'Himachal Pradesh', featured: true, imageUrl: img('photo-1626621341517-bbf3d9990a23'),
    description: 'Snow-capped Himalayan peaks, pine forests, Solang Valley adventures and the road to Rohtang Pass.' },
  { slug: 'kerala', name: 'Kerala', state: 'Kerala', featured: true, imageUrl: img('photo-1602216056096-3b40cc0c9944'),
    description: 'Houseboats on the Alleppey backwaters, Munnar tea gardens and Ayurvedic retreats.' },
  { slug: 'agra', name: 'Agra', state: 'Uttar Pradesh', featured: false, imageUrl: img('photo-1564507592333-c60657eea523'),
    description: 'Home of the Taj Mahal, Agra Fort and Mughal gardens along the Yamuna.' },
  { slug: 'varanasi', name: 'Varanasi', state: 'Uttar Pradesh', featured: false, imageUrl: '/places/varanasi.jpg',
    description: 'One of the world\'s oldest living cities: ghats, the evening Ganga aarti and narrow lanes full of history.' },
];

interface RouteSeed {
  mode: TransportMode;
  number: string;
  operator: string;
  name?: string;
  cls: string;
  from: string;
  to: string;
  slug: string;
  minutes: number;
  price: number; // rupees per seat
  point?: string; // departure airport / bus terminal
  times: string[]; // IST departure time for each of the 3 dated departures
  capacity: number;
  /** class the seeded price/capacity is for */
  baseClass: string;
}

/** Which classes each operator / route sells (shown to customers; other classes appear as "not available"). */
const FLIGHT_CLASSES: Record<string, string[]> = {
  IndiGo: ['ECONOMY'], // IndiGo is an all-economy airline
  'Alliance Air': ['ECONOMY'],
  Vistara: ['ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS'],
  'Air India': ['ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS', 'FIRST'],
};
const BUS_CLASSES: Record<string, string[]> = {
  'HRTC-201': ['AC_SEATER', 'AC_SLEEPER', 'SEATER'],
  'PT-512': ['AC_SLEEPER', 'SLEEPER', 'AC_SEATER'],
  'RSRTC-77': ['AC_SEATER', 'SEATER', 'AC_SLEEPER'],
  'KSRTC-AIR5': ['AC_SEATER', 'AC_SLEEPER', 'SLEEPER', 'SEATER'],
  'UPSRTC-19': ['AC_SEATER', 'SEATER'],
};
// Trains seeded by earlier versions of this project (not in the dataset extract)
const LEGACY_TRAIN_CLASSES: Record<string, string[]> = { '12049': ['CC', 'EC'], '10111': ['UR', 'SL', '3A', '2A'], '22436': ['CC', 'EC'] };

function classesForRoute(mode: Mode, number: string, operator: string): string[] {
  if (mode === 'flight') return FLIGHT_CLASSES[operator] ?? ['ECONOMY'];
  if (mode === 'bus') return BUS_CLASSES[number] ?? ['AC_SEATER'];
  return TRAIN_DATA.trains.find((t) => t.number === number)?.classes ?? LEGACY_TRAIN_CLASSES[number] ?? [];
}

const ROUTES: RouteSeed[] = [
  // ---- flights
  { mode: 'flight', number: '6E-2141', operator: 'IndiGo', cls: 'Economy', from: 'Mumbai', point: 'Mumbai Airport (BOM)', to: 'Goa', slug: 'goa', minutes: 70, price: 3899, times: ['06:15', '11:40', '18:05'], capacity: 40, baseClass: 'ECONOMY' },
  { mode: 'flight', number: 'AI-883', operator: 'Air India', cls: 'Economy', from: 'Delhi', point: 'Delhi Airport (DEL)', to: 'Goa', slug: 'goa', minutes: 150, price: 6499, times: ['07:10', '13:25', '19:45'], capacity: 40, baseClass: 'ECONOMY' },
  { mode: 'flight', number: 'UK-829', operator: 'Vistara', cls: 'Economy', from: 'Bengaluru', point: 'Bengaluru Airport (BLR)', to: 'Goa', slug: 'goa', minutes: 75, price: 4299, times: ['08:00', '12:30', '17:20'], capacity: 40, baseClass: 'ECONOMY' },
  { mode: 'flight', number: '6E-2312', operator: 'IndiGo', cls: 'Economy', from: 'Delhi', point: 'Delhi Airport (DEL)', to: 'Jaipur', slug: 'jaipur', minutes: 60, price: 2999, times: ['06:40', '14:10', '20:30'], capacity: 40, baseClass: 'ECONOMY' },
  { mode: 'flight', number: 'AI-612', operator: 'Air India', cls: 'Economy', from: 'Mumbai', point: 'Mumbai Airport (BOM)', to: 'Jaipur', slug: 'jaipur', minutes: 105, price: 4599, times: ['09:15', '15:00', '21:10'], capacity: 40, baseClass: 'ECONOMY' },
  { mode: 'flight', number: '9I-801', operator: 'Alliance Air', cls: 'Economy', from: 'Delhi', point: 'Delhi Airport (DEL)', to: 'Kullu (Manali)', slug: 'manali', minutes: 85, price: 7899, times: ['06:50', '10:30', '07:05'], capacity: 40, baseClass: 'ECONOMY' },
  { mode: 'flight', number: '6E-6411', operator: 'IndiGo', cls: 'Economy', from: 'Bengaluru', point: 'Bengaluru Airport (BLR)', to: 'Kochi', slug: 'kerala', minutes: 80, price: 3499, times: ['07:30', '13:45', '19:15'], capacity: 40, baseClass: 'ECONOMY' },
  { mode: 'flight', number: 'AI-933', operator: 'Air India', cls: 'Economy', from: 'Delhi', point: 'Delhi Airport (DEL)', to: 'Varanasi', slug: 'varanasi', minutes: 90, price: 4199, times: ['08:20', '12:55', '18:40'], capacity: 40, baseClass: 'ECONOMY' },
  // ---- buses
  { mode: 'bus', number: 'HRTC-201', operator: 'HRTC', name: 'Himsuta Volvo', cls: 'Volvo AC Semi-Sleeper', from: 'Delhi', point: 'Delhi ISBT Kashmere Gate', to: 'Manali', slug: 'manali', minutes: 780, price: 1650, times: ['18:30', '19:30', '18:30'], capacity: 36, baseClass: 'AC_SEATER' },
  { mode: 'bus', number: 'PT-512', operator: 'Paulo Travels', cls: 'Volvo AC Sleeper', from: 'Mumbai', point: 'Mumbai Sion Circle', to: 'Panaji (Goa)', slug: 'goa', minutes: 660, price: 1399, times: ['19:00', '20:15', '19:00'], capacity: 30, baseClass: 'AC_SLEEPER' },
  { mode: 'bus', number: 'RSRTC-77', operator: 'RSRTC', name: 'Pink City Volvo', cls: 'Volvo AC Seater', from: 'Delhi', point: 'Delhi Bikaner House', to: 'Jaipur', slug: 'jaipur', minutes: 330, price: 799, times: ['07:00', '13:00', '22:30'], capacity: 44, baseClass: 'AC_SEATER' },
  { mode: 'bus', number: 'KSRTC-AIR5', operator: 'KSRTC', name: 'Airavat Club Class', cls: 'Scania AC Multi-axle', from: 'Bengaluru', point: 'Bengaluru Shantinagar TTMC', to: 'Kochi', slug: 'kerala', minutes: 600, price: 1249, times: ['20:30', '21:45', '20:30'], capacity: 44, baseClass: 'AC_SEATER' },
  { mode: 'bus', number: 'UPSRTC-19', operator: 'UPSRTC', name: 'Janrath AC', cls: 'AC Seater', from: 'Delhi', point: 'Delhi ISBT Anand Vihar', to: 'Agra', slug: 'agra', minutes: 240, price: 549, times: ['06:30', '09:30', '16:00'], capacity: 40, baseClass: 'AC_SEATER' },
];
// [title, destinationSlug, days, description, inclusions, imageId, pricePerPersonRupees]
const TOURS: [string, string, number, string, string, string, number][] = [
  ['Goa Beaches & Old Goa Heritage', 'goa', 4, 'North and South Goa beaches, Basilica of Bom Jesus, a spice farm lunch and a Mandovi sunset cruise.', 'Hotel, Breakfast, AC transport, Guide, Cruise', 'photo-1507525428034-b723cf961d3e', 14999],
  ['Royal Jaipur Explorer', 'jaipur', 3, 'Amber Fort, City Palace, Jantar Mantar and Hawa Mahal with a traditional Rajasthani dinner at Chokhi Dhani.', 'Hotel, Breakfast, Dinner, Guide, Entry tickets', 'photo-1599661046289-e31897846e41', 11999],
  ['Manali Snow Adventure', 'manali', 5, 'Solang Valley, Atal Tunnel, Hadimba Temple, river rafting on the Beas and a bonfire night.', 'Hotel, All meals, Volvo transfers, Activities', 'photo-1605649487212-47bdab064df7', 18999],
  ['Kerala Backwaters & Munnar', 'kerala', 6, 'Munnar tea estates, Thekkady spice trail and an overnight Alleppey houseboat stay.', 'Hotels, Houseboat, Meals, Transfers', 'photo-1593693397690-362cb9666fc2', 24999],
  ['Taj Mahal Sunrise Tour', 'agra', 2, 'Sunrise at the Taj Mahal, Agra Fort, Mehtab Bagh and a Mughlai food walk.', 'Hotel, Breakfast, Guide, Entry tickets', 'photo-1524492412937-b28074a5d7da', 7999],
  ['Varanasi Ghats & Ganga Aarti', 'varanasi', 3, 'Boat ride at dawn, the evening Ganga aarti, Sarnath and the old city lanes.', 'Hotel, Breakfast, Boat ride, Guide', 'photo-1585136917228-a7e3ac9b1dd2', 9499],
];

async function upsertUsers() {
  for (const u of DEMO_USERS) {
    const passwordHash = await bcrypt.hash(u.password, 10);
    await db
      .insert(users)
      .values({ name: u.name, email: u.email, phone: u.phone, passwordHash, role: u.role })
      .onConflictDoNothing();
  }
  const all = await db.select().from(users);
  const byEmail = (e: string) => all.find((u) => u.email.toLowerCase() === e)!;
  return { admin: byEmail('admin@travelvista.local'), priya: byEmail('priya@travelvista.local'), rahul: byEmail('rahul@travelvista.local') };
}

/** On re-run, only fill in columns that are still empty (never overwrites admin edits). */
const fillIfEmpty = {
  target: [transportRoutes.mode, transportRoutes.serviceNumber],
  set: {
    departurePoint: sql`coalesce(${transportRoutes.departurePoint}, excluded.departure_point)`,
    sourceNote: sql`coalesce(${transportRoutes.sourceNote}, excluded.source_note)`,
  },
};

async function hasOfferings(tx: Tx, column: AnyPgColumn, id: number) {
  const [{ n }] = await tx.select({ n: count() }).from(offerings).where(eq(column, id));
  return n > 0;
}

/** Insert an offering together with its first ("base") travel class, which carries the price and capacity. */
async function newOffering(tx: Tx, values: typeof offerings.$inferInsert, baseCode: string) {
  const [o] = await tx.insert(offerings).values(values).returning();
  const mode = values.type as Mode;
  const [fc] = await tx
    .insert(fareClasses)
    .values({ offeringId: o.id, code: baseCode, label: fareClassDef(mode, baseCode)!.label, pricePaise: values.pricePaise, capacity: values.capacity })
    .returning();
  return { offering: o, baseClass: fc };
}

/** Seed a booking + its successful charge, and bump the class and offering booked counts to match. */
async function seedBooking(tx: Tx, reference: string, userId: number, offeringId: number, fareClassId: number, unitPricePaise: number, quantity: number) {
  const price = computePrice(unitPricePaise, quantity);
  const [b] = await tx
    .insert(bookings)
    .values({ reference, userId, offeringId, fareClassId, ...price, status: 'confirmed' })
    .onConflictDoNothing()
    .returning();
  if (!b) return;
  await tx.update(fareClasses).set({ bookedCount: sql`${fareClasses.bookedCount} + ${quantity}` }).where(eq(fareClasses.id, fareClassId));
  await tx.update(offerings).set({ bookedCount: sql`${offerings.bookedCount} + ${quantity}` }).where(eq(offerings.id, offeringId));
  await tx.insert(payments).values({
    bookingId: b.id, type: 'charge', status: 'success', amountPaise: price.totalPaise,
    description: 'Initial booking (demo data)', transactionRef: `PAY-SEED-${reference.slice(3)}`,
  });
}

async function main() {
  console.log('Seeding TravelVista demo data...');
  const demo = await upsertUsers();

  for (const d of DESTINATIONS) await db.insert(destinations).values(d).onConflictDoNothing();
  const dests = await db.select().from(destinations);
  const destId = (slug: string) => dests.find((d) => d.slug === slug)!.id;

  // ---- flight, train and bus routes + their dated departures
  for (const r of ROUTES) {
    await db
      .insert(transportRoutes)
      .values({
        mode: r.mode, operator: r.operator, serviceNumber: r.number, serviceName: r.name ?? null, serviceClass: r.cls,
        departureCity: r.from, departurePoint: r.point ?? null, arrivalCity: r.to, destinationId: destId(r.slug), durationMinutes: r.minutes,
      })
      .onConflictDoUpdate(fillIfEmpty);
    const [route] = await db
      .select()
      .from(transportRoutes)
      .where(and(eq(transportRoutes.mode, r.mode), eq(transportRoutes.serviceNumber, r.number)));
    await db.transaction(async (tx) => {
      if (await hasOfferings(tx, offerings.routeId, route.id)) return;
      for (const [i, offset] of [5, 12, 26].entries()) {
        const startAt = day(offset, r.times[i]);
        const isSoldOutDemo = r.number === '6E-2141' && i === 0;
        const { offering: o, baseClass } = await newOffering(tx, {
          type: r.mode, routeId: route.id, startAt, endAt: new Date(startAt.getTime() + r.minutes * 60_000),
          pricePaise: rupees(r.price + i * Math.round(r.price * 0.08)), capacity: isSoldOutDemo ? 2 : r.capacity,
        }, r.baseClass);
        // SOLD-OUT demo: Rahul holds both seats on the first Mumbai -> Goa flight (IndiGo sells Economy only)
        if (isSoldOutDemo) await seedBooking(tx, 'TV-DEMOSOLD', demo.rahul.id, o.id, baseClass.id, o.pricePaise, 2);
      }
    });
  }

  // ---- trains from the DataMeet open dataset (see scripts/build-train-data.ts)
  for (const t of TRAIN_DATA.trains) {
    await db
      .insert(transportRoutes)
      .values({
        mode: 'train', operator: 'Indian Railways', serviceNumber: t.number, serviceName: t.name, serviceClass: t.cls,
        departureCity: t.from, departurePoint: t.fromStation, arrivalCity: t.to, destinationId: destId(t.slug),
        durationMinutes: t.minutes, sourceNote: TRAIN_SOURCE_NOTE,
      })
      .onConflictDoUpdate(fillIfEmpty);
    const [route] = await db
      .select()
      .from(transportRoutes)
      .where(and(eq(transportRoutes.mode, 'train'), eq(transportRoutes.serviceNumber, t.number)));
    await db.transaction(async (tx) => {
      if (await hasOfferings(tx, offerings.routeId, route.id)) return;
      for (const offset of [5, 12, 26]) {
        const startAt = day(offset, t.departure);
        await newOffering(tx, {
          type: 'train', routeId: route.id, startAt, endAt: new Date(startAt.getTime() + t.minutes * 60_000),
          pricePaise: t.farePaise, capacity: fareClassDef('train', t.baseClass)!.capacity,
        }, t.baseClass);
      }
    });
  }

  // ---- tour packages + departures
  for (const [title, slug, days, description, inclusions, imageId, price] of TOURS) {
    await db.insert(tourPackages).values({ title, destinationId: destId(slug), durationDays: days, description, inclusions, imageUrl: '' }).onConflictDoNothing();
    const [tour] = await db.select().from(tourPackages).where(and(eq(tourPackages.title, title), eq(tourPackages.destinationId, destId(slug))));
    await db.transaction(async (tx) => {
      if (await hasOfferings(tx, offerings.tourPackageId, tour.id)) return;
      for (const offset of [10, 24, 45]) {
        // "Last spot" demo: the first Jaipur departure has exactly ONE spot (use it to demo concurrent checkout)
        const capacity = slug === 'jaipur' && offset === 10 ? 1 : 15;
        await newOffering(tx, {
          type: 'tour', tourPackageId: tour.id, startAt: day(offset, '08:00'), endAt: day(offset + days - 1, '18:00'),
          pricePaise: rupees(price), capacity,
        }, 'STANDARD');
      }
      // A COMPLETED past departure of the Goa tour that Priya travelled on, so she can leave a review
      if (slug === 'goa') {
        const { offering: past, baseClass } = await newOffering(tx, {
          type: 'tour', tourPackageId: tour.id, startAt: day(-20, '08:00'), endAt: day(-20 + days - 1, '18:00'),
          pricePaise: rupees(price - 1000), capacity: 15,
        }, 'STANDARD');
        await seedBooking(tx, 'TV-DEMOPAST', demo.priya.id, past.id, baseClass.id, past.pricePaise, 2);
      }
    });
  }

  // ---- Travel classes: give every FUTURE flight/train/bus departure all the classes its route runs.
  // Prices are derived from the departure's base class with typical fare ratios. Idempotent; never touches past trips.
  const futureTransport = await db
    .select({ id: offerings.id, type: offerings.type, number: transportRoutes.serviceNumber, operator: transportRoutes.operator })
    .from(offerings)
    .innerJoin(transportRoutes, eq(transportRoutes.id, offerings.routeId))
    .where(sql`${offerings.startAt} > now()`);
  for (const o of futureTransport) {
    const mode = o.type as Mode;
    const codes = classesForRoute(mode, o.number, o.operator);
    await db.transaction(async (tx) => {
      const existing = await tx.select().from(fareClasses).where(eq(fareClasses.offeringId, o.id)).orderBy(fareClasses.id);
      const base = existing[0];
      if (!base) return;
      const missing = codes.filter((c) => !existing.some((e) => e.code === c));
      await ensureFareClasses(tx, o.id, mode, missing.map((code) => ({
        code,
        pricePaise: derivePricePaise(mode, base.code, base.pricePaise, code),
        capacity: fareClassDef(mode, code)!.capacity,
      })));
    });
  }

  // Destination photos: fill in the default photo only where a destination has none yet
  // (photos uploaded by an admin, and the bundled Varanasi photo, are never overwritten).
  for (const d of DESTINATIONS) {
    await db
      .update(destinations)
      .set({ imageUrl: d.imageUrl })
      .where(and(eq(destinations.slug, d.slug), eq(destinations.imageUrl, '')));
  }

  // Tours now use drawn landmark scenes. Clear the stock photos that older seeds set (admin-chosen photos are kept).
  await db
    .update(tourPackages)
    .set({ imageUrl: '' })
    .where(sql`${tourPackages.imageUrl} like 'https://images.unsplash.com/%' and ${tourPackages.title} in ${TOURS.map((t) => t[0])}`);

  // Instagram post for the Ganga Aarti tour (only fills it in if an admin hasn't set one)
  await db
    .update(tourPackages)
    .set({ instagramUrl: GANGA_AARTI_INSTAGRAM })
    .where(and(eq(tourPackages.title, 'Varanasi Ghats & Ganga Aarti'), isNull(tourPackages.instagramUrl)));

  const [{ n: offeringCount }] = await db.select({ n: count() }).from(offerings);
  const [{ n: bookingCount }] = await db.select({ n: count() }).from(bookings);
  const byMode = await db.select({ mode: transportRoutes.mode, n: count() }).from(transportRoutes).groupBy(transportRoutes.mode).orderBy(transportRoutes.mode);
  console.log(`Done. ${dests.length} destinations, ${byMode.map((m) => `${m.n} ${m.mode} routes`).join(', ')}, ${offeringCount} offerings, ${bookingCount} bookings in the database.`);
  console.log('Demo logins:');
  for (const u of DEMO_USERS) console.log(`  ${u.role.padEnd(8)} ${u.email}  /  ${u.password}`);
}

main()
  .then(() => pool.end())
  .catch(async (err) => {
    console.error(err);
    await pool.end();
    process.exit(1);
  });
