import mongoose, { type ClientSession } from 'mongoose';

/**
 * Runs `work` in a MongoDB transaction and returns its result. The driver retries the whole
 * callback on `TransientTransactionError` and the commit on `UnknownTransactionCommitResult`,
 * so `work` must be safe to run more than once (every write in it is conditional or inside
 * the transaction). Any other error aborts the transaction and is rethrown.
 */
export async function withTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session));
  } finally {
    await session.endSession();
  }
}
