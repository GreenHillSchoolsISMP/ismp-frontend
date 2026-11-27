import type { QueryClient } from '@tanstack/react-query';

/**
 * Everything that reads the catalogue, the admin lists and the forms people
 * file reports and requests through. After any change all of it is read again,
 * so a new department, subcategory, service or title shows up everywhere.
 */
const CATALOGUE_KEYS = [
  'admin-catalogue',
  'departments',
  'categories',
  'subcategories',
  'department-subcategories',
  'service-categories',
  'service-subcategories',
  'services',
  'incident-title-options',
  'service-title-options',
] as const;

export function invalidateCatalogue(queryClient: QueryClient) {
  return Promise.all(
    CATALOGUE_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] }))
  );
}
