import mongoose from 'mongoose';

/** Connects to MongoDB, or stops the server with a clear message if it can't. */
export async function connectDB(uri: string | undefined, dbName: string): Promise<void> {
  if (!uri) {
    console.error('MongoDB connection failed: MONGODB_URI is not set in .env');
    process.exit(1);
  }
  try {
    const conn = await mongoose.connect(uri, { dbName });
    // Only the host and database name: the connection string holds the password.
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  } catch (err) {
    console.error(`MongoDB connection failed: ${(err as Error).message}`);
    process.exit(1);
  }
}
