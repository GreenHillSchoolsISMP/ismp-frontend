import {
  isRequiredFieldComplete,
  type FormMode,
  type ReportValues,
  type RequiredField,
} from "./validation";

/** A detail the progress bar can count. */
export type ProgressField = RequiredField;

/** The two halves of the form, as the progress bar groups their details. */
export const PROGRESS_PARTS: readonly (readonly ProgressField[])[] = [
  ["subcategory", "campus", "title"],
  ["location", "description"],
];

/** Every detail the bar counts, in reading order. */
export const PROGRESS_FIELDS: readonly ProgressField[] = PROGRESS_PARTS.flat();

/** How many details both parts ask for, altogether. */
export const PROGRESS_FIELD_COUNT = PROGRESS_FIELDS.length;

/** What the bar shows: how many details count, out of how many are asked. */
export interface FormProgress {
  filled: number;
  total: number;
}

/**
 * The one progress calculation every form shares.
 *
 * A detail counts only once it is valid by the same rules the form uses for its
 * error messages, so typing one character never counts. Optional answers are
 * not in `PROGRESS_FIELDS`, so they never move the bar. An answer that was
 * already there when the form opened — the campus the staff account defaults
 * to, say — only counts once the person changes it, or as soon as the rest of
 * its part is in, so the bar always starts at 0%.
 */
export function progressFor(
  data: ReportValues,
  mode: FormMode,
  confirmed: ReadonlySet<ProgressField>
): FormProgress {
  const valid = new Set(
    PROGRESS_FIELDS.filter((field) =>
      isRequiredFieldComplete(field, data, mode)
    )
  );

  const filled = PROGRESS_FIELDS.filter((field) => {
    if (!valid.has(field)) return false;
    if (confirmed.has(field)) return true;
    const part = PROGRESS_PARTS.find((fields) => fields.includes(field));
    return part
      ? part.every((other) => other === field || valid.has(other))
      : true;
  }).length;

  return { filled, total: PROGRESS_FIELD_COUNT };
}
