import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it } from 'vitest';
import { persistCatalogue } from './catalogueCache';

const KEY = ['departments'] as const;

beforeEach(() => window.localStorage.clear());

describe('persistCatalogue', () => {
  it('saves a list once it has loaded', async () => {
    const client = new QueryClient();
    persistCatalogue(client, [KEY]);

    await client.prefetchQuery({ queryKey: KEY, queryFn: async () => [{ id: 1 }] });

    expect(JSON.parse(window.localStorage.getItem('ismp.catalogue.["departments"]')!)).toEqual([{ id: 1 }]);
  });

  it('puts the saved list in the cache, already stale, on the next visit', () => {
    window.localStorage.setItem('ismp.catalogue.["departments"]', JSON.stringify([{ id: 2 }]));
    const client = new QueryClient();

    persistCatalogue(client, [KEY]);

    expect(client.getQueryData(KEY)).toEqual([{ id: 2 }]);
    expect(client.getQueryState(KEY)?.dataUpdatedAt).toBe(0);
  });

  it('ignores an unreadable saved copy', () => {
    window.localStorage.setItem('ismp.catalogue.["departments"]', '{oops');
    const client = new QueryClient();

    expect(() => persistCatalogue(client, [KEY])).not.toThrow();
    expect(client.getQueryData(KEY)).toBeUndefined();
  });

  it('fills a first-ever visit from the starter copy, already stale', () => {
    const client = new QueryClient();

    persistCatalogue(client, [KEY], [[KEY, [{ id: 9 }]]]);

    expect(client.getQueryData(KEY)).toEqual([{ id: 9 }]);
    expect(client.getQueryState(KEY)?.dataUpdatedAt).toBe(0);
  });

  it('prefers what was saved over the starter copy', () => {
    window.localStorage.setItem('ismp.catalogue.["departments"]', JSON.stringify([{ id: 2 }]));
    const client = new QueryClient();

    persistCatalogue(client, [KEY], [[KEY, [{ id: 9 }]]]);

    expect(client.getQueryData(KEY)).toEqual([{ id: 2 }]);
  });
});
