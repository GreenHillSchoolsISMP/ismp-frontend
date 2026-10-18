import { QueryClient } from "@tanstack/react-query";

/**
 * A single QueryClient shared by the whole app.
 *
 * Catalogue data (departments, categories, campuses, services, help content)
 * changes rarely, so it is cached for a while and not refetched on every mount.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});
