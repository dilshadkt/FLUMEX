import mongoose from 'mongoose';
import type { Logger } from './logger';

const SERVER_SELECTION_TIMEOUT_MS = 10_000;

// Unknown fields in a query filter are dropped, never passed through to MongoDB.
mongoose.set('strictQuery', true);

/**
 * Bookings and seat counts change together inside transactions, which MongoDB allows only on
 * a replica set (Atlas clusters are replica sets) or through mongos.
 */
async function assertTransactionsAvailable(): Promise<void> {
  const db = mongoose.connection.db;
  if (!db) throw new Error('MongoDB connection has no database handle');
  const hello: { setName?: unknown; msg?: unknown } = await db.admin().command({ hello: 1 });
  const isReplicaSet = typeof hello.setName === 'string';
  const isMongos = hello.msg === 'isdbgrid';
  if (!isReplicaSet && !isMongos) {
    throw new Error(
      'MongoDB is a standalone server: transactions need a replica set (use a MongoDB Atlas cluster)',
    );
  }
}

export async function connectDatabase(uri: string, logger: Logger): Promise<void> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS });
  await assertTransactionsAvailable();
  // Make sure the unique and partial indexes the booking rules rely on exist before serving.
  await Promise.all(Object.values(mongoose.models).map((model) => model.createIndexes()));
  logger.info({ db: mongoose.connection.name }, 'Connected to MongoDB');
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
