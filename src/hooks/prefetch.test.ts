import type { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import {
  prefetchPublicCatalogue,
  prefetchReportData,
  queryKeys,
} from './useCatalogue';

/** A stand-in client that only records what was asked to be prefetched. */
function fakeClient() {
  const prefetchQuery = vi.fn().mockResolvedValue(undefined);
  return {
    client: { prefetchQuery } as unknown as QueryClient,
    keys: () =>
      prefetchQuery.mock.calls.map(
        (call) => (call[0] as { queryKey: readonly unknown[] }).queryKey
      ),
  };
}

describe('prefetchPublicCatalogue', () => {
  it('loads the teams, their help content and the campuses up front', () => {
    const { client, keys } = fakeClient();

    prefetchPublicCatalogue(client);

    expect(keys()).toEqual([
      queryKeys.departments,
      queryKeys.departmentFaqs,
      queryKeys.campuses,
    ]);
  });
});

describe('prefetchReportData', () => {
  it('loads the campuses and the department subcategories for an incident', () => {
    const { client, keys } = fakeClient();

    prefetchReportData(client, 'incident', 7);

    expect(keys()).toEqual([
      queryKeys.campuses,
      queryKeys.departmentSubcategories(7),
    ]);
  });

  it('loads the campuses and the services for a service request', () => {
    const { client, keys } = fakeClient();

    prefetchReportData(client, 'service', 7);

    expect(keys()).toEqual([queryKeys.campuses, queryKeys.services(7)]);
  });
});
