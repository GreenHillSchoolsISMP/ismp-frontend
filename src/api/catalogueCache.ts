import type { QueryClient, QueryKey } from "@tanstack/react-query";

const PREFIX = "ismp.catalogue.";

function storageKey(key: QueryKey) {
  return PREFIX + JSON.stringify(key);
}

/**
 * Keeps the last good copy of rarely-changing lists (teams, help content,
 * campuses) in the browser. On the next visit the lists are there before the
 * network answers, so the team cards draw at once even when the server is slow
 * to wake; the data is marked stale, so a fresh copy still loads behind it.
 */
export function persistCatalogue(
  queryClient: QueryClient,
  keys: readonly QueryKey[],
  /** Starter copies for a first-ever visit, used only when nothing was saved. */
  seeds: ReadonlyArray<readonly [QueryKey, unknown]> = []
) {
  const wanted = new Map(keys.map((key) => [JSON.stringify(key), key]));

  for (const key of keys) {
    try {
      const raw = window.localStorage.getItem(storageKey(key));
      if (raw && queryClient.getQueryData(key) === undefined) {
        // updatedAt 0: instantly stale, so it is refreshed in the background.
        queryClient.setQueryData(key, JSON.parse(raw), { updatedAt: 0 });
      }
    } catch {
      // Storage blocked or the copy is unreadable: carry on without it.
    }
  }

  for (const [key, data] of seeds) {
    if (queryClient.getQueryData(key) === undefined) {
      queryClient.setQueryData(key, data, { updatedAt: 0 });
    }
  }

  return queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success") return;
    const hash = JSON.stringify(event.query.queryKey);
    if (!wanted.has(hash)) return;
    try {
      window.localStorage.setItem(
        storageKey(event.query.queryKey),
        JSON.stringify(event.query.state.data)
      );
    } catch {
      // Full or blocked storage only costs the head start.
    }
  });
}
