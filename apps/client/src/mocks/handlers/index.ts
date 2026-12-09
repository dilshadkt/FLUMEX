import { adminHandlers } from './admin';
import { authHandlers } from './auth';
import { bookingHandlers } from './bookings';
import { courseHandlers } from './courses';
import { paymentHandlers } from './payments';

export const handlers = [
  ...authHandlers,
  ...courseHandlers,
  ...bookingHandlers,
  ...paymentHandlers,
  ...adminHandlers,
];
