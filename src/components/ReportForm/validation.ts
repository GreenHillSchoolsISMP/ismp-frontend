import type { IncidentFormErrors } from "./types";
import { OTHER_SERVICE } from "./serviceFields";

/** The two kinds of report the staff form can file. */
export type FormMode = "incident" | "service";

/** The shortest title the form takes: one or two keys is not an answer. */
export const MIN_TITLE_LENGTH = 5;

/** The shortest description the form takes. */
export const MIN_DESCRIPTION_LENGTH = 10;

/** What the title reads while it holds something, but not enough. */
export const SHORT_TITLE = `At least ${MIN_TITLE_LENGTH} characters`;

/** What the description reads while it holds something, but not enough. */
export const SHORT_DESCRIPTION = `At least ${MIN_DESCRIPTION_LENGTH} characters`;

/**
 * The details every form has to be given, whether it files an incident or a
 * request: part 1 asks for the first three and part 2 for the last two.
 */
export type RequiredField =
  | "title"
  | "subcategory"
  | "campus"
  | "school"
  | "location"
  | "description";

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
    subcategory: "Please select a subcategory",
  },
};

/** Shown when "Other" is chosen as the service but nothing is typed. */
export const SERVICE_OTHER_REQUIRED = "Enter the service you need";

/** Whatever a form has typed so far; both variants fit this shape. */
export interface ReportValues {
  title: string;
  category?: string;
  subcategory: string;
  campus: string;
  school?: string;
  location: string;
  description: string;
  required_by?: string;
  /** Service mode: the service typed in when "Other" is chosen. */
  service_other?: string;
  /**
   * Service mode: true when the chosen department has service subcategories,
   * so one must be picked before a service. Absent means no subcategory step.
   */
  subcategoryRequired?: boolean;
}

/**
 * Whether one required detail would pass the check the form makes before it
 * lets the person move on. The progress bar counts a detail only when this is
 * true, so the bar and the error messages can never disagree.
 */
export function isRequiredFieldComplete(
  field: RequiredField,
  data: ReportValues,
  mode: FormMode = "incident"
): boolean {
  switch (field) {
    case "title":
      return mode === "incident"
        ? data.title.trim().length > 0
        : data.title.trim().length >= MIN_TITLE_LENGTH;
    case "description":
      return data.description.trim().length >= MIN_DESCRIPTION_LENGTH;
    case "location":
      // Only incidents ask where; a service request has no location.
      return mode === "service" || data.location.trim().length > 0;
    case "campus":
      return data.campus.length > 0;
    case "school":
      return (data.school ?? "").length > 0;
    // Incident mode requires a subcategory alongside its selected title
    // category; service mode uses the selected service instead.
    case "subcategory":
      return mode === "service"
        ? (data.category ?? "").length > 0 &&
            (!data.subcategoryRequired || data.subcategory.length > 0)
        : data.subcategory.length > 0;
  }
}

/**
 * The hint a field shows while it holds too little to count, or null when it is
 * empty (the required message covers that) or good enough.
 */
export function shortFieldMessage(
  field: string,
  value: string,
  mode: FormMode = "service"
): string | null {
  const typed = value.trim();
  if (!typed) return null;
  if (
    field === "title" &&
    mode === "service" &&
    typed.length < MIN_TITLE_LENGTH
  )
    return SHORT_TITLE;
  if (field === "description" && typed.length < MIN_DESCRIPTION_LENGTH)
    return SHORT_DESCRIPTION;
  return null;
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
    else if (!isRequiredFieldComplete("title", data, mode))
      found.title = SHORT_TITLE;
    // Incident mode has no separate category field: picking a subcategory is
    // what establishes both the subcategory and its parent category.
    if (mode === "service") {
      // A department with subcategories asks for one before the service.
      if (data.subcategoryRequired && !data.subcategory)
        found.subcategory = messages.subcategory;
      if (!data.category) found.category = messages.category;
      else if (
        data.category === OTHER_SERVICE &&
        !(data.service_other ?? "").trim()
      )
        found.service_other = SERVICE_OTHER_REQUIRED;
    }
    if (mode === "incident" && !data.subcategory)
      found.subcategory = messages.subcategory;
    if (!data.campus) found.campus = "Please select a campus";
    else if (!data.school) found.school = "Please select a school";
    return found;
  }

  if (mode === "incident" && !data.location.trim())
    found.location = "Location is required";
  if (!data.description.trim()) found.description = "Description is required";
  else if (!isRequiredFieldComplete("description", data, mode))
    found.description = SHORT_DESCRIPTION;
  if (
    mode === "service" &&
    data.required_by &&
    new Date(data.required_by).getTime() < Date.now()
  ) {
    found.required_by = "Required-by date and time cannot be in the past";
  }
  return found;
}

/** The first bad field on a part, in the order the fields are read. */
export function firstErrorOn(
  found: IncidentFormErrors,
  which: 1 | 2,
  mode: FormMode = "service"
): keyof IncidentFormErrors | undefined {
  // An incident is read subcategory, campus, then title (the title is a
  // dropdown of the subcategory's titles, or a typed one under "Others"); a
  // service request keeps title first.
  const partOne: (keyof IncidentFormErrors)[] =
    mode === "incident"
      ? ["subcategory", "campus", "school", "title"]
      : ["subcategory", "category", "service_other", "title", "campus", "school"];
  const order: (keyof IncidentFormErrors)[] =
    which === 1 ? partOne : ["required_by", "location", "description"];
  return order.find((field) => found[field]);
}

/**
 * A step of the form, counted from 1. The incident form and the public form
 * have three; a service request has more when its service asks many questions.
 */
export type FormStep = number;

/**
 * The fields each step asks for, in reading order. An incident reads what
 * happened, then where, then the story; a service request reads what is
 * needed, then where and when, then the details.
 */
export const STEP_FIELDS: Record<
  FormMode,
  readonly (readonly (keyof IncidentFormErrors)[])[]
> = {
  incident: [
    ["subcategory", "title"],
    ["campus", "school", "location"],
    ["description"],
  ],
  service: [
    ["subcategory", "category", "service_other", "title"],
    ["campus", "school", "required_by"],
    ["description"],
  ],
};

/** What is still missing on one step, keyed by field name. */
export function collectStepErrors(
  step: FormStep,
  data: ReportValues,
  mode: FormMode = "incident"
): IncidentFormErrors {
  const all = { ...collectErrors(1, data, mode), ...collectErrors(2, data, mode) };
  const found: IncidentFormErrors = {};
  // A step with no fixed fields (a page of service questions) has no errors here.
  for (const field of STEP_FIELDS[mode][step - 1] ?? []) {
    if (all[field]) found[field] = all[field];
  }
  return found;
}

/** The first step (from 1) that still has something missing, if any. */
export function firstIncompleteStep(
  data: ReportValues,
  mode: FormMode = "incident"
): FormStep | null {
  for (const step of [1, 2, 3] as const) {
    if (Object.keys(collectStepErrors(step, data, mode)).length > 0) return step;
  }
  return null;
}

/** The first bad field on a step, in the order the step reads them. */
export function firstErrorInStep(
  found: IncidentFormErrors,
  step: FormStep,
  mode: FormMode = "incident"
): keyof IncidentFormErrors | undefined {
  return (STEP_FIELDS[mode][step - 1] ?? []).find((field) => found[field]);
}
