import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS, type DataPaginationProps } from '@/components/ui/data-pagination';

import type { PageResult } from '@/types';

export type { PageResult };

type PagerProps = Pick<DataPaginationProps, 'page' | 'pageSize' | 'total' | 'onPageChange' | 'onPageSizeChange'>;

const readSize = (storageKey?: string, sizes: number[] = PAGE_SIZE_OPTIONS, fallback = DEFAULT_PAGE_SIZE) => {
  if (!storageKey) return fallback;
  try {
    const n = Number(localStorage.getItem(`pageSize:${storageKey}`));
    return sizes.includes(n) ? n : fallback;
  } catch {
    return fallback;
  }
};

/** A list that starts at a different size from 10 (e.g. a compact card): its own default and choices. */
export interface PageSizeOpts { defaultPageSize?: number; pageSizeOptions?: number[] }

/**
 * Page number and page size for one list.
 * - Starts at 10 rows (or the size last chosen for this list on this device, when `storageKey` is given).
 * - Goes back to page 1 whenever `resetKey` changes (search, filters, sort, tab). The reset happens in the
 *   same render, so a list never fetches the old page with the new filters.
 * - Changing the page size also goes back to page 1.
 */
export const usePageState = ({ resetKey = '', storageKey, defaultPageSize, pageSizeOptions }: { resetKey?: string; storageKey?: string } & PageSizeOpts = {}) => {
  const [state, setState] = useState(() => ({ page: 1, pageSize: readSize(storageKey, pageSizeOptions, defaultPageSize), key: resetKey }));
  if (state.key !== resetKey) setState((s) => ({ ...s, page: 1, key: resetKey }));
  const page = state.key === resetKey ? state.page : 1;

  const setPage = useCallback((p: number) => setState((s) => (s.page === p ? s : { ...s, page: Math.max(1, p) })), []);
  const setPageSize = useCallback((size: number) => {
    try { if (storageKey) localStorage.setItem(`pageSize:${storageKey}`, String(size)); } catch { /* private mode */ }
    setState((s) => ({ ...s, page: 1, pageSize: size }));
  }, [storageKey]);

  return { page, pageSize: state.pageSize, setPage, setPageSize };
};

/**
 * Client-side paging for lists that are already in memory and stay small (announcements, notifications).
 * Search and filtering stay with the caller: pass the filtered array and a `resetKey` built from the filters.
 */
export const useClientPagination = <T,>(items: T[], opts: { resetKey?: string; storageKey?: string } & PageSizeOpts = {}) => {
  const { page, pageSize, setPage, setPageSize } = usePageState(opts);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, totalPages); // a delete on the last page lands on the new last page
  useEffect(() => { if (current !== page) setPage(current); }, [current, page, setPage]);
  const pageItems = useMemo(() => items.slice((current - 1) * pageSize, current * pageSize), [items, current, pageSize]);
  const pagination: PagerProps = { page: current, pageSize, total, onPageChange: setPage, onPageSizeChange: setPageSize };
  return { pageItems, pagination };
};

/**
 * Server-side paging: only the visible page is fetched.
 * - `fetchPage(page, pageSize)` is called again when the page, the page size or `resetKey` changes.
 * - Previous rows stay on screen while the next page loads (no flicker); `loading` is true meanwhile.
 * - Out-of-order answers are ignored, so fast clicking never shows the wrong page.
 * - `reload({ silent: true })` refreshes in the background without any loading state.
 */
export const useServerPagination = <T,>(
  fetchPage: (page: number, pageSize: number) => Promise<PageResult<T>>,
  opts: { resetKey?: string; storageKey?: string } = {},
) => {
  const resetKey = opts.resetKey ?? '';
  const { page, pageSize, setPage, setPageSize } = usePageState(opts);
  const [data, setData] = useState<PageResult<T> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;
  const requestId = useRef(0);
  const silentNext = useRef(false);
  // When the server pulls an out-of-range page back (e.g. the last row of the last page was removed) the page
  // number is corrected without fetching the same rows a second time.
  const alreadyHave = useRef<string | null>(null);

  useEffect(() => {
    const signature = `${page}|${pageSize}|${resetKey}|${tick}`;
    if (alreadyHave.current === signature) { alreadyHave.current = null; return; }
    alreadyHave.current = null;
    const id = ++requestId.current;
    const silent = silentNext.current;
    silentNext.current = false;
    if (!silent) setLoading(true);
    fetchRef.current(page, pageSize)
      .then((result) => {
        if (id !== requestId.current) return;
        setData(result);
        setError('');
        if (result.page !== page) {
          alreadyHave.current = `${result.page}|${pageSize}|${resetKey}|${tick}`;
          setPage(result.page);
        }
      })
      .catch((e) => {
        if (id !== requestId.current) return;
        if (!silent) setError(e instanceof Error && e.message ? e.message : 'This list could not be loaded.');
      })
      .finally(() => { if (id === requestId.current) setLoading(false); });
  }, [page, pageSize, resetKey, tick, setPage]);

  const reload = useCallback((o: { silent?: boolean } = {}) => {
    silentNext.current = !!o.silent;
    setTick((t) => t + 1);
  }, []);

  const total = data?.total ?? 0;
  const pagination: PagerProps = { page: data ? Math.min(page, Math.max(1, data.totalPages)) : page, pageSize, total, onPageChange: setPage, onPageSizeChange: setPageSize };
  return {
    items: data?.items ?? ([] as T[]),
    total,
    loading,
    /** True only before the first answer arrives: show a skeleton then, keep old rows afterwards. */
    initialLoading: loading && !data,
    error,
    reload,
    pagination,
  };
};
