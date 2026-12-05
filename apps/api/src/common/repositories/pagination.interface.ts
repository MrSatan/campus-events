/**
 * Standard pagination query parameters accepted by list repository methods.
 */
export interface PaginationQuery {
  page: number;
  limit: number;
}

/**
 * Standard paginated result wrapper returned by repository queries.
 */
export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}
