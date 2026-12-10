// Opt-in server-side paging for list routes.
//
// A list route pages ONLY when the request carries ?page=. Without it the route answers exactly as before
// (a plain array, or its old object), so existing callers, exports and scripts keep working unchanged.
// With it the route answers { items, total, page, pageSize, totalPages }.

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 100;

export interface PageRequest {
  page: number;
  pageSize: number;
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const toInt = (v: unknown): number => {
  const n = Number.parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) ? n : Number.NaN;
};

/** Reads ?page= and ?pageSize=. Returns null when the caller did not ask for paging. */
export const readPageRequest = (query: Record<string, unknown>): PageRequest | null => {
  if (query.page === undefined || query.page === null || query.page === '') return null;
  const rawPage = toInt(query.page);
  const page = Number.isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;
  const rawSize = toInt(query.pageSize);
  // Any size from 1 to 100 is accepted (the overview previews ask for 3 or 4); junk falls back to 10.
  const pageSize = Number.isNaN(rawSize) || rawSize < 1 ? DEFAULT_PAGE_SIZE : Math.min(rawSize, MAX_PAGE_SIZE);
  return { page, pageSize };
};

/**
 * Pulls the requested page back onto the last real page (e.g. after the last row of the last page was deleted),
 * so a list never shows an empty page while records still exist.
 */
export const clampPage = (req: PageRequest, total: number): PageRequest & { totalPages: number; skip: number } => {
  const totalPages = Math.max(1, Math.ceil(total / req.pageSize));
  const page = Math.min(req.page, totalPages);
  return { page, pageSize: req.pageSize, totalPages, skip: (page - 1) * req.pageSize };
};

export const pageResult = <T>(items: T[], total: number, req: PageRequest): PageResult<T> => {
  const { page, pageSize, totalPages } = clampPage(req, total);
  return { items, total, page, pageSize, totalPages };
};

/** Turns an inclusive date-only end ("2026-12-10") into the end of that day, so the whole day is included. */
export const endOfDayIfDateOnly = (value: string): Date => {
  const d = new Date(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value.trim()) && !Number.isNaN(d.getTime())) d.setUTCHours(23, 59, 59, 999);
  return d;
};
