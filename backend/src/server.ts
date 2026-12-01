import { createApp } from './app.js';
import { pool } from './db/index.js';
import { env } from './env.js';

const app = createApp();
const server = app.listen(env.PORT, () => {
  console.log(`TravelVista API listening on http://localhost:${env.PORT}`);
});

function shutdown() {
  server.close(() => pool.end().then(() => process.exit(0)));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
