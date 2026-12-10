import type { PaginationQuery, Paginated } from '@app/shared';

export function skipFor({ page, limit }: PaginationQuery): number {
  return (page - 1) * limit;
}

export function toPaginated<T>(items: T[], total: number, query: PaginationQuery): Paginated<T> {
  return { items, page: query.page, limit: query.limit, total };
}
