import type { IncidentFormErrors } from "./types";

/** The two kinds of report the staff form can file. */
export type FormMode = "incident" | "service";

/** The message each part-1 field shows when it is still empty. */
export const FIELD_ERRORS: Record<
  FormMode,
  { title: string; category: string; subcategory: string }
> = {
  incident: {
    title: "Incident title is required",
    category: "Please select a category",
    subcategory: "Please select a subcategory",
  },
  service: {
    title: "Request title is required",
    category: "Please select a service",
    subcategory: "Please select an option",
  },
};

/** Whatever a form has typed so far; both variants fit this shape. */
export interface ReportValues {
  title: string;
  category?: string;
  subcategory: string;
  campus: string;
  location: string;
  description: string;
  required_by?: string;
}

/** The answers still missing on one part, keyed by field name. */
export function collectErrors(
  which: 1 | 2,
  data: ReportValues,
  mode: FormMode = "incident"
): IncidentFormErrors {
  const found: IncidentFormErrors = {};
  const messages = FIELD_ERRORS[mode];

  if (which === 1) {
    if (!data.title.trim()) found.title = messages.title;
    // Incident mode has no separate category field: picking a subcategory is
    // what establishes both the subcategory and its parent category.
    if (mode === "service" && !data.category) found.category = messages.category;
    if (mode === "incident" && !data.subcategory)
      found.subcategory = messages.subcategory;
    if (!data.campus) found.campus = "Please select a campus";
    return found;
  }

  if (!data.location.trim()) found.location = "Location is required";
  if (!data.description.trim()) found.description = "Description is required";
  if (
    mode === "service" &&
    data.required_by &&
    new Date(data.required_by).getTime() < Date.now()
  ) {
    found.required_by = "Required-by date and time cannot be in the past";
  }
  return found;
}

/**
 * The first bad field on a part, in the order the fields are read. In incident
 * mode the subcategory comes before the title, because the title is a dropdown
 * of that subcategory's incident titles.
 */
export function firstErrorOn(
  found: IncidentFormErrors,
  which: 1 | 2
): keyof IncidentFormErrors | undefined {
  const order: (keyof IncidentFormErrors)[] =
    which === 1
      ? ["subcategory", "title", "category", "campus"]
      : ["required_by", "location", "description"];
  return order.find((field) => found[field]);
}
