import type { ReportField } from "../../pages/PublicReport/types";

/** A detail the progress bar can count. */
export type ProgressField = ReportField;

/** The two halves of the form, as the progress bar groups their details. */
export const PROGRESS_PARTS: readonly (readonly ReportField[])[] = [
  ["title", "subcategory", "campus"],
  ["location", "description"],
];

/** Every detail the bar counts, in reading order. */
export const PROGRESS_FIELDS: readonly ReportField[] = PROGRESS_PARTS.flat();

/**
 * How many details count as answered.
 *
 * An answer that was already there when the form opened — the campus the
 * staff account defaults to, say — only counts once the person changes it, or
 * as soon as the rest of its part is in, so the bar always starts at 0%.
 */
export function countProgress(
  isFilled: (field: ReportField) => boolean,
  confirmed: ReadonlySet<ReportField>
): number {
  const filled = new Set(PROGRESS_FIELDS.filter(isFilled));

  return PROGRESS_FIELDS.filter((field) => {
    if (!filled.has(field)) return false;
    if (confirmed.has(field)) return true;
    const part = PROGRESS_PARTS.find((fields) => fields.includes(field));
    return part ? part.every((other) => other === field || filled.has(other)) : true;
  }).length;
}
