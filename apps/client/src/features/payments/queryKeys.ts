import type { MyPaymentsQuery } from '@app/shared';

export const paymentKeys = {
  all: ['payments'] as const,
  lists: () => [...paymentKeys.all, 'mine'] as const,
  list: (query: MyPaymentsQuery) => [...paymentKeys.lists(), query] as const,
};
