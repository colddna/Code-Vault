// Starts the API for the website's browser tests (web/e2e, run with `npm run test:e2e`).
// Playwright runs this; you don't need to.
//
// It only ever uses its own database, code-vault-w7-e2e: it wipes it, loads the guest showcase
// into it, then starts the API. Unlike `npm run seed:showcase`, it never writes to api/.env,
// so the real SHOWCASE_USER_ID there is left alone.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { loadConfig } from '../src/config.js';
import { connectDB } from '../src/db.js';
import { createApp } from '../src/app.js';
import { Entry, RevokedToken, Topic, User } from '../src/models/index.js';
import { loadShowcase } from '../src/showcase/parse.js';
import { seedShowcase } from '../src/showcase/seed.js';

export const E2E_DB_NAME = 'code-vault-w7-e2e';

const config = loadConfig();
if (config.dbName !== E2E_DB_NAME) {
  console.error(`Refusing to start: the browser tests only use "${E2E_DB_NAME}", not "${config.dbName}".`);
  process.exit(1);
}

await connectDB(config.mongoUri, config.dbName);
if (mongoose.connection.name !== E2E_DB_NAME) {
  console.error(`Refusing to wipe database "${mongoose.connection.name}".`);
  process.exit(1);
}

// A clean start every run, then the indexes (unique, text, TTL) the app relies on.
await Promise.all([User.deleteMany({}), Topic.deleteMany({}), Entry.deleteMany({}), RevokedToken.deleteMany({})]);
await Promise.all([User.syncIndexes(), Topic.syncIndexes(), Entry.syncIndexes(), RevokedToken.syncIndexes()]);

const showcaseDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'showcase');
const { userId } = await seedShowcase(loadShowcase(showcaseDir));
// The guest routes read this on every request.
process.env.SHOWCASE_USER_ID = userId;

createApp(config).listen(config.port, () => {
  console.log(`Code Vault API for browser tests at http://localhost:${config.port} (database ${E2E_DB_NAME})`);
});
