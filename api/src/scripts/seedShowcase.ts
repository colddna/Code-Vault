// Creates (or resets) the showcase vault that guests browse, from the Markdown in api/showcase.
//
//   npm run seed:showcase -w api
//
// Running it again wipes the showcase's topics and entries and loads the files fresh, so every
// showcase entry gets the date of that run. Real accounts are never touched.
// Afterwards SHOWCASE_USER_ID is saved in api/.env (or printed, where there is no .env, such as
// on the host): restart the API to use it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { loadConfig } from '../config.js';
import { connectDB } from '../db.js';
import { loadShowcase } from '../showcase/parse.js';
import { seedShowcase } from '../showcase/seed.js';

/** The Week 6 app's live database: never written to from here. */
const WEEK_6_DB = 'code-vault';

// api/showcase and api/.env, from src/scripts (tsx) or dist/scripts (built).
const apiDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const showcaseDir = path.join(apiDir, 'showcase');
const envPath = path.join(apiDir, '.env');

const { mongoUri, dbName } = loadConfig();
if (dbName === WEEK_6_DB) {
  console.error(`Refusing to seed "${WEEK_6_DB}", the Week 6 app's database. Set DB_NAME in .env.`);
  process.exit(1);
}

// Read and check every file before connecting, so a mistake in the Markdown changes nothing.
const topics = loadShowcase(showcaseDir);

await connectDB(mongoUri, dbName);
try {
  const result = await seedShowcase(topics);
  // The search index must exist before guests search.
  await mongoose.model('Entry').syncIndexes();
  console.log(`Showcase vault ready in "${dbName}": ${result.topics} topics, ${result.entries} entries.`);

  const line = `SHOWCASE_USER_ID=${result.userId}`;
  if (fs.existsSync(envPath)) {
    const env = fs.readFileSync(envPath, 'utf8');
    const updated = /^SHOWCASE_USER_ID=.*$/m.test(env)
      ? env.replace(/^SHOWCASE_USER_ID=.*$/m, line)
      : `${env.trimEnd()}\n\n# The showcase account guests browse (written by npm run seed:showcase).\n${line}\n`;
    fs.writeFileSync(envPath, updated);
    console.log(`${line} saved in api/.env. Restart the API to use it.`);
  } else {
    console.log(`No api/.env here: set ${line} in the host's environment, then restart the API.`);
  }
} finally {
  await mongoose.disconnect();
}
