import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { afterAll, beforeAll, beforeEach } from 'vitest';
// Importing the models registers them, so `mongoose.models` is complete for index creation.
import '../../src/modules/auth/session.model';
import '../../src/modules/bookings/booking.model';
import '../../src/modules/courses/course.model';
import '../../src/modules/payments/payment.model';
import '../../src/modules/users/user.model';
import '../../src/modules/webhooks/webhookEvent.model';

mongoose.set('strictQuery', true);

/**
 * Gives a test file its own in-memory MongoDB replica set (transactions need one) and an
 * empty database before every test. Indexes are kept: the partial unique indexes are what
 * the race tests exercise. Call once at the top of a test file.
 */
export function useTestDatabase(): void {
  let replSet: MongoMemoryReplSet | undefined;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(replSet.getUri('flumex_test'));
    await Promise.all(Object.values(mongoose.models).map((model) => model.createIndexes()));
  });

  beforeEach(async () => {
    await Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({})));
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await replSet?.stop();
  });
}
