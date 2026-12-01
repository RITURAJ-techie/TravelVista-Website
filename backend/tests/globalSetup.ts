import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';

/** Creates travelvista_test if needed, applies the committed migrations and empties every table. */
export default async function setup() {
  const base = process.env.DATABASE_URL!;
  const testUrl = process.env.TEST_DATABASE_URL ?? base.replace(/\/[^/?]+(\?|$)/, '/travelvista_test$1');
  const dbName = new URL(testUrl).pathname.slice(1);

  const admin = new pg.Client({ connectionString: base });
  await admin.connect();
  const exists = await admin.query('select 1 from pg_database where datname = $1', [dbName]);
  if (exists.rowCount === 0) await admin.query(`create database "${dbName}"`);
  await admin.end();

  const pool = new pg.Pool({ connectionString: testUrl });
  await migrate(drizzle(pool), { migrationsFolder: './drizzle' });
  await pool.query('truncate reviews, payments, bookings, offerings, enquiries, transport_routes, tour_packages, destinations, users restart identity cascade');
  await pool.end();
}
