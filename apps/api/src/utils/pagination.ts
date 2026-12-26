/**
 * Parses page / limit query params safely and returns values ready for Prisma.
 *  - page  : min 1  (defaults to 1)
 *  - take  : min 1, max 100  (defaults to 20)
 *  - skip  : derived from page and take
 */
export function parsePagination(query: Record<string, unknown>) {
  const page = Math.max(parseInt(query['page'] as string) || 1, 1);
  const take = Math.min(Math.max(parseInt(query['limit'] as string) || 20, 1), 100);
  const skip = (page - 1) * take;
  return { page, take, skip };
}
