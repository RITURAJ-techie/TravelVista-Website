/**
 * Demo data. SAFE TO RE-RUN:
 *  - users, destinations, flights, hotels and tour packages are inserted with
 *    ON CONFLICT DO NOTHING on their natural unique keys (email, slug, flight number, name...)
 *  - dated offerings are only created for a catalog item that has NO offerings yet,
 *    so re-running never duplicates them (even on a different day)
 *  - nothing is ever deleted, so existing bookings and payments are preserved
 *
 * Run with:  npm run db:seed
 */
import bcrypt from 'bcryptjs';
import { and, count, eq, sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { db, pool, type Tx } from './index.js';
import { bookings, destinations, flights, hotels, offerings, payments, tourPackages, users } from './schema.js';
import { computePrice } from '../lib/pricing.js';

const img = (id: string, w = 1200) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;

/** A date N days from today at a given IST clock time */
function day(offset: number, time = '10:00'): Date {
  const today = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10); // today's date in IST
  const d = new Date(`${today}T${time}:00+05:30`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d;
}
const rupees = (r: number) => r * 100;

const DEMO_USERS = [
  { name: 'TravelVista Admin', email: 'admin@travelvista.local', password: 'Admin@123', role: 'admin' as const, phone: '+91 98000 00001' },
  { name: 'Priya Sharma', email: 'priya@travelvista.local', password: 'Customer@123', role: 'customer' as const, phone: '+91 98000 00002' },
  { name: 'Rahul Verma', email: 'rahul@travelvista.local', password: 'Customer@123', role: 'customer' as const, phone: '+91 98000 00003' },
];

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
  { slug: 'varanasi', name: 'Varanasi', state: 'Uttar Pradesh', featured: false, imageUrl: img('photo-1561361513-2d000a50f0dc'),
    description: 'One of the world\'s oldest living cities: ghats, the evening Ganga aarti and narrow lanes full of history.' },
];

// [flightNumber, airline, from, to, destinationSlug, minutes, basePriceRupees]
const FLIGHTS: [string, string, string, string, string, number, number][] = [
  ['6E-2141', 'IndiGo', 'Mumbai', 'Goa', 'goa', 70, 3899],
  ['AI-883', 'Air India', 'Delhi', 'Goa', 'goa', 150, 6499],
  ['UK-829', 'Vistara', 'Bengaluru', 'Goa', 'goa', 75, 4299],
  ['6E-2312', 'IndiGo', 'Delhi', 'Jaipur', 'jaipur', 60, 2999],
  ['AI-612', 'Air India', 'Mumbai', 'Jaipur', 'jaipur', 105, 4599],
  ['9I-801', 'Alliance Air', 'Delhi', 'Kullu (Manali)', 'manali', 85, 7899],
  ['6E-6411', 'IndiGo', 'Bengaluru', 'Kochi', 'kerala', 80, 3499],
  ['AI-933', 'Air India', 'Delhi', 'Varanasi', 'varanasi', 90, 4199],
];

// [name, destinationSlug, stars, address, amenities, imageId, pricePerNightRupees]
const HOTELS: [string, string, number, string, string, string, number][] = [
  ['Seabreeze Candolim Resort', 'goa', 4, 'Candolim Beach Road, North Goa', 'Pool, Breakfast, Wi-Fi, Beach access', 'photo-1566073771259-6a8506099945', 5500],
  ['Palolem Palm Cottages', 'goa', 3, 'Palolem Beach, South Goa', 'Breakfast, Wi-Fi, Sea view', 'photo-1571003123894-1f0594d2b5d9', 3200],
  ['Rambagh Heritage Haveli', 'jaipur', 5, 'Bhawani Singh Road, Jaipur', 'Pool, Spa, Breakfast, Wi-Fi, Heritage walk', 'photo-1542314831-068cd1dbfeeb', 9800],
  ['Snow Valley Retreat', 'manali', 4, 'Old Manali Road, Manali', 'Mountain view, Heater, Breakfast, Wi-Fi', 'photo-1551882547-ff40c63fe5fa', 4800],
  ['Backwater Bliss Resort', 'kerala', 4, 'Punnamada, Alleppey', 'Lake view, Ayurveda spa, Breakfast', 'photo-1520250497591-112f2f40a3f4', 6200],
  ['Taj View Residency', 'agra', 3, 'Fatehabad Road, Agra', 'Rooftop Taj view, Breakfast, Wi-Fi', 'photo-1582719478250-c89cae4dc85b', 3600],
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

async function hasOfferings(tx: Tx, column: AnyPgColumn, id: number) {
  const [{ n }] = await tx.select({ n: count() }).from(offerings).where(eq(column, id));
  return n > 0;
}

/** Seed a booking + its successful charge, and bump the offering's booked_count to match. */
async function seedBooking(tx: Tx, reference: string, userId: number, offeringId: number, unitPricePaise: number, quantity: number) {
  const price = computePrice(unitPricePaise, quantity);
  const [b] = await tx
    .insert(bookings)
    .values({ reference, userId, offeringId, ...price, status: 'confirmed' })
    .onConflictDoNothing()
    .returning();
  if (!b) return;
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

  // ---- flights + departures
  for (const [flightNumber, airline, from, to, slug, minutes, price] of FLIGHTS) {
    await db.insert(flights).values({ flightNumber, airline, departureCity: from, arrivalCity: to, destinationId: destId(slug), durationMinutes: minutes }).onConflictDoNothing();
    const [flight] = await db.select().from(flights).where(eq(flights.flightNumber, flightNumber));
    await db.transaction(async (tx) => {
      if (await hasOfferings(tx, offerings.flightId, flight.id)) return;
      const times = ['06:15', '11:40', '18:05'];
      for (const [i, offset] of [5, 12, 26].entries()) {
        const startAt = day(offset, times[i]);
        const isSoldOutDemo = flightNumber === '6E-2141' && offset === 5;
        const [o] = await tx.insert(offerings).values({
          type: 'flight', flightId: flight.id, startAt, endAt: new Date(startAt.getTime() + minutes * 60_000),
          pricePaise: rupees(price + i * 400), capacity: isSoldOutDemo ? 2 : 40,
        }).returning();
        // SOLD-OUT demo: Rahul holds both seats on the first Mumbai -> Goa departure
        if (isSoldOutDemo) await seedBooking(tx, 'TV-DEMOSOLD', demo.rahul.id, o.id, o.pricePaise, 2);
      }
    });
  }

  // ---- hotels + dated stays (fixed check-in / check-out, price per room for the full stay)
  for (const [name, slug, stars, address, amenities, imageId, perNight] of HOTELS) {
    await db.insert(hotels).values({ name, destinationId: destId(slug), starRating: stars, address, amenities, imageUrl: img(imageId, 900),
      description: `A ${stars}-star stay in ${dests.find((d) => d.slug === slug)!.name}. ${amenities}.` }).onConflictDoNothing();
    const [hotel] = await db.select().from(hotels).where(and(eq(hotels.name, name), eq(hotels.destinationId, destId(slug))));
    await db.transaction(async (tx) => {
      if (await hasOfferings(tx, offerings.hotelId, hotel.id)) return;
      for (const [checkIn, nights] of [[7, 3], [18, 2], [33, 4]]) {
        await tx.insert(offerings).values({
          type: 'hotel', hotelId: hotel.id, startAt: day(checkIn, '14:00'), endAt: day(checkIn + nights, '11:00'),
          pricePaise: rupees(perNight * nights), capacity: 8,
        });
      }
    });
  }

  // ---- tour packages + departures
  for (const [title, slug, days, description, inclusions, imageId, price] of TOURS) {
    await db.insert(tourPackages).values({ title, destinationId: destId(slug), durationDays: days, description, inclusions, imageUrl: img(imageId, 900) }).onConflictDoNothing();
    const [tour] = await db.select().from(tourPackages).where(and(eq(tourPackages.title, title), eq(tourPackages.destinationId, destId(slug))));
    await db.transaction(async (tx) => {
      if (await hasOfferings(tx, offerings.tourPackageId, tour.id)) return;
      for (const offset of [10, 24, 45]) {
        // "Last spot" demo: the first Jaipur departure has exactly ONE spot (use it to demo concurrent checkout)
        const capacity = slug === 'jaipur' && offset === 10 ? 1 : 15;
        await tx.insert(offerings).values({
          type: 'tour', tourPackageId: tour.id, startAt: day(offset, '08:00'), endAt: day(offset + days - 1, '18:00'),
          pricePaise: rupees(price), capacity,
        });
      }
      // A COMPLETED past departure of the Goa tour that Priya travelled on, so she can leave a review
      if (slug === 'goa') {
        const [past] = await tx.insert(offerings).values({
          type: 'tour', tourPackageId: tour.id, startAt: day(-20, '08:00'), endAt: day(-20 + days - 1, '18:00'),
          pricePaise: rupees(price - 1000), capacity: 15,
        }).returning();
        await seedBooking(tx, 'TV-DEMOPAST', demo.priya.id, past.id, past.pricePaise, 2);
      }
    });
  }

  const [{ n: offeringCount }] = await db.select({ n: count() }).from(offerings);
  const [{ n: bookingCount }] = await db.select({ n: count() }).from(bookings);
  console.log(`Done. ${dests.length} destinations, ${offeringCount} offerings, ${bookingCount} bookings in the database.`);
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
