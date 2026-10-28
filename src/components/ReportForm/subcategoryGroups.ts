import type { SubcategoryDto } from "../../api/types";
import type { Option } from "../../data/departments";

/** A dropdown group: the parent category, with its subcategories under it. */
export interface SubcategoryGroup {
  label: string;
  items: Option[];
}

/** Heading for rows the API returned without a parent category name. */
export const UNGROUPED_SUBCATEGORIES = "All subcategories";

/**
 * The department's subcategories grouped under their parent category, in the
 * order `GET /departments/<id>/subcategories/` returns them.
 *
 * Both report form variants build their dropdown from here, so they show the
 * same headings, the same option text and the same order for a department.
 */
export function groupSubcategories(
  rows: readonly SubcategoryDto[]
): SubcategoryGroup[] {
  const groups = new Map<string, Option[]>();
  for (const row of rows) {
    const key = row.category_name?.trim() || UNGROUPED_SUBCATEGORIES;
    const option = { value: String(row.id), label: row.name };
    const bucket = groups.get(key);
    if (bucket) bucket.push(option);
    else groups.set(key, [option]);
  }
  return [...groups.entries()].map(([label, items]) => ({ label, items }));
}

/** The grouped options in one flat list, in the order they are shown. */
export function flattenGroups(groups: readonly SubcategoryGroup[]): Option[] {
  return groups.flatMap((group) => group.items);
}
