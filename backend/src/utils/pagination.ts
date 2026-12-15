export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface BoundedListOptions {
  page?: number | string;
  limit?: number | string;
  defaultLimit?: number;
  maxLimit?: number;
}

/**
 * Safely executes a Mongoose query with an upper document cap (preventing unbounded scans)
 * and optional page/limit pagination, while staying compatible with unit-test array mocks.
 */
export async function executeBoundedList<T = any>(
  cursor: any,
  model: { countDocuments: (filter: any) => Promise<number> | any },
  filter: Record<string, unknown>,
  options: BoundedListOptions = {}
): Promise<{ docs: T[]; meta?: PaginationMeta }> {
  const maxLimit = options.maxLimit ?? 100;
  const defaultLimit = Math.min(maxLimit, options.defaultLimit ?? maxLimit);

  const hasExplicitPage =
    options.page !== undefined && options.page !== null && String(options.page).trim() !== '';
  const hasExplicitLimit =
    options.limit !== undefined && options.limit !== null && String(options.limit).trim() !== '';

  const rawPage = hasExplicitPage ? Number(options.page) : 1;
  const rawLimit = hasExplicitLimit ? Number(options.limit) : defaultLimit;

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(maxLimit, Math.floor(rawLimit))
      : defaultLimit;

  if (typeof cursor?.limit === 'function') {
    if (hasExplicitPage || hasExplicitLimit) {
      const skip = (page - 1) * limit;
      const [docs, total] = await Promise.all([
        cursor.skip(skip).limit(limit),
        model.countDocuments(filter),
      ]);
      return {
        docs: docs as T[],
        meta: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      };
    }

    const docs = await cursor.limit(defaultLimit);
    return { docs: docs as T[] };
  }

  const docs = await cursor;
  return { docs: docs as T[] };
}
