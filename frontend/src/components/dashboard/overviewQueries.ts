import { useEffect } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';

/**
 * Overview previews use the app's existing React Query client (already provided in App.tsx), which gives:
 * - one request per card even when several refresh triggers fire together (deduplicated);
 * - cached rows shown instantly when you come back to the overview, refreshed in the background (no skeleton, no flicker);
 * - a refresh when the browser window regains focus (React Query only watches tab visibility, so window focus is
 *   added by useOverviewFocusRefresh below; data fetched in the last 5 seconds is not fetched again);
 * - a refresh every 60 seconds while the page is visible (paused in background tabs). There is no real-time
 *   channel in this app, so polling is the fallback the spec asks for.
 */
export const overviewKeys = {
  all: ['overview'] as const,
  activity: ['overview', 'recent-activity'] as const,
  reviewQueue: ['overview', 'review-queue'] as const,
};

export const OVERVIEW_QUERY_OPTIONS = {
  staleTime: 5_000,
  refetchOnMount: true,
  refetchOnWindowFocus: true,
  refetchInterval: 60_000,
  refetchIntervalInBackground: false,
  retry: 1,
} as const;

/** Call after an approval, rejection, payment confirmation or membership change so both previews refresh. */
export const invalidateOverview = (client: QueryClient) => client.invalidateQueries({ queryKey: overviewKeys.all });

/** Refetch the overview previews when the window regains focus (only if older than the 5-second stale time). */
export const useOverviewFocusRefresh = (enabled: boolean) => {
  const client = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    const onFocus = () => { client.refetchQueries({ queryKey: overviewKeys.all, type: 'active', stale: true }); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [client, enabled]);
};
