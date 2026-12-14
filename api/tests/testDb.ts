import mongoose from 'mongoose';
import { Entry, RevokedToken, Topic, User } from '../src/models/index.js';
import { resetRateLimits } from '../src/middleware/rateLimits.js';

// Tests use their own database on the same cluster, never the app's real data.
export const TEST_DB_NAME = 'code-vault-w7-test';

export async function connectTestDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set: copy .env.example to .env and fill it in');

  await mongoose.connect(uri, { dbName: TEST_DB_NAME });
  if (mongoose.connection.name !== TEST_DB_NAME) {
    throw new Error(`Refusing to run tests against database "${mongoose.connection.name}"`);
  }
  // Build the indexes (unique, text, TTL) before any test relies on them.
  await Promise.all([User.syncIndexes(), Topic.syncIndexes(), Entry.syncIndexes(), RevokedToken.syncIndexes()]);
}

/** Before each test: an empty database and fresh rate-limit counts. */
export async function clearTestDb() {
  await Promise.all([
    User.deleteMany({}),
    Topic.deleteMany({}),
    Entry.deleteMany({}),
    RevokedToken.deleteMany({}),
    resetRateLimits(),
  ]);
}

export async function disconnectTestDb() {
  await mongoose.disconnect();
}
