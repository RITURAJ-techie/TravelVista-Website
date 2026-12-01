import 'dotenv/config';
import { defineConfig } from 'vitest/config';

// Tests run against a SEPARATE database (travelvista_test) on the same PostgreSQL server,
// so running them never touches your demo data.
const base = process.env.DATABASE_URL ?? 'postgres://travelvista:travelvista_dev_pw@127.0.0.1:5433/travelvista';
const testUrl = process.env.TEST_DATABASE_URL ?? base.replace(/\/[^/?]+(\?|$)/, '/travelvista_test$1');

export default defineConfig({
  test: {
    globalSetup: ['./tests/globalSetup.ts'],
    env: { DATABASE_URL: testUrl, TEST_DATABASE_URL: testUrl, UPLOAD_DIR: '.cache/test-uploads', JWT_SECRET: process.env.JWT_SECRET ?? 'test-secret-at-least-16-chars' },
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
