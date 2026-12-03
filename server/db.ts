import mongoose from 'mongoose';

let mongoConnected = false;
let lastMongoError: string | null = null;

export async function connectMongoDB(): Promise<boolean> {
  if (mongoose.connection.readyState === 1) {
    mongoConnected = true;
    lastMongoError = null;
    return true;
  }

  // Accept both variable names used in Vercel deployments. MONGODB_URI is canonical;
  // MONGODB_URL remains supported for existing production environments.
  const uri = process.env.MONGODB_URI?.trim() || process.env.MONGODB_URL?.trim();
  if (!uri) {
    mongoConnected = false;
    lastMongoError = 'MONGODB_URI is not configured; using in-memory storefront fallback.';
    console.log('[DB] MONGODB_URI not set. Running with in-memory seeded storefront store.');
    return false;
  }

  const dbName = process.env.MONGODB_DB_NAME?.trim() || undefined;

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, {
      ...(dbName ? { dbName } : {}),
      serverSelectionTimeoutMS: 5000,
    });
    mongoConnected = true;
    lastMongoError = null;
    console.log(`[DB] Connected to MongoDB via Mongoose${dbName ? ` (db: ${dbName})` : ''}.`);
    return true;
  } catch (err: any) {
    mongoConnected = false;
    lastMongoError = err?.message || 'Failed to connect to MongoDB';
    console.error('[DB] MongoDB connection error, falling back to in-memory store:', lastMongoError);
    return false;
  }
}

export function isMongoConnected(): boolean {
  return mongoConnected && mongoose.connection.readyState === 1;
}

export function getDbStatus() {
  return {
    provider: isMongoConnected() ? 'mongodb' : 'in-memory-fallback',
    connected: isMongoConnected(),
    configured: Boolean(process.env.MONGODB_URI?.trim()),
    dbName: process.env.MONGODB_DB_NAME?.trim() || null,
    message: isMongoConnected()
      ? 'MongoDB connected'
      : lastMongoError || 'Using in-memory fallback store',
  };
}
