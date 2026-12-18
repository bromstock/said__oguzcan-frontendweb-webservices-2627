import { BadRequestException } from '@nestjs/common';

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 100;

export interface Pagination {
  page: number;
  pageSize: number;
  offset: number;
}

interface PaginationQuery {
  page?: unknown;
  pageSize?: unknown;
}

function parsePositiveInteger(
  value: unknown,
  field: string,
  defaultValue: number,
): number {
  if (value === undefined) {
    return defaultValue;
  }

  const parsedValue =
    typeof value === 'string' && /^\d+$/.test(value.trim())
      ? Number(value.trim())
      : value;
  if (
    typeof parsedValue !== 'number' ||
    !Number.isSafeInteger(parsedValue) ||
    parsedValue < 1
  ) {
    throw new BadRequestException(`${field} must be a positive integer`);
  }
  return parsedValue;
}

export function parsePagination(query: PaginationQuery): Pagination {
  const page = parsePositiveInteger(query.page, 'page', DEFAULT_PAGE);
  const pageSize = parsePositiveInteger(
    query.pageSize,
    'pageSize',
    DEFAULT_PAGE_SIZE,
  );
  if (pageSize > MAX_PAGE_SIZE) {
    throw new BadRequestException(
      `pageSize cannot exceed ${MAX_PAGE_SIZE}`,
    );
  }

  const offset = (page - 1) * pageSize;
  if (!Number.isSafeInteger(offset)) {
    throw new BadRequestException('page is too large');
  }
  return { page, pageSize, offset };
}

export function normalizeSearch(search: unknown): string {
  if (search === undefined) {
    return '';
  }
  if (typeof search !== 'string') {
    throw new BadRequestException('Search must be a string');
  }
  return search.trim();
}
