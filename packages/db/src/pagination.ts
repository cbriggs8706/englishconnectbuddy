export const DEFAULT_PAGE_SIZE = 1000;

export type SupabaseRangeQuery<Row> = {
  range(from: number, to: number): PromiseLike<{
    data: Row[] | null;
    error: unknown;
  }>;
};

export type PaginatedQueryResult<Row> =
  | {
      data: Row[];
      error: null;
      loadedCount: number;
    }
  | {
      data: null;
      error: unknown;
      loadedCount: number;
    };

export type FetchAllPagesOptions = {
  pageSize?: number;
  missingDataMessage?: string;
};

export async function fetchAllPages<Row>(
  createQuery: () => SupabaseRangeQuery<Row>,
  options: FetchAllPagesOptions = {},
): Promise<PaginatedQueryResult<Row>> {
  const pageSize = options.pageSize ?? DEFAULT_PAGE_SIZE;
  const rows: Row[] = [];
  let from = 0;

  while (true) {
    const to = from + pageSize - 1;
    const { data, error } = await createQuery().range(from, to);

    if (error || !data) {
      return {
        data: null,
        error: error ?? new Error(options.missingDataMessage ?? "No data returned"),
        loadedCount: rows.length,
      };
    }

    rows.push(...data);

    if (data.length < pageSize) {
      return {
        data: rows,
        error: null,
        loadedCount: rows.length,
      };
    }

    from += pageSize;
  }
}
