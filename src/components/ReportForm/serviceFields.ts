import type { ServiceDto } from "../../api/types";

/**
 * The value the service dropdown holds while "Other" is chosen. It is never
 * sent to the backend: the typed service name is sent instead.
 */
export const OTHER_SERVICE = "__other_service__";

/**
 * The value the subcategory dropdown holds while "Other" is chosen. It is never
 * sent to the backend: the request goes in with the typed service name only.
 */
export const OTHER_SUBCATEGORY = "__other_subcategory__";

/**
 * A question's "Other" choice sends what the person typed, as "Other: <text>".
 * The text is kept with the prefix so a half-finished "Other" can be told from
 * an unanswered question.
 */
export const OTHER_ANSWER_PREFIX = "Other: ";
/** Value of the "Other" entry in a question's dropdown. It is never sent. */
export const OTHER_OPTION_VALUE = "__other_answer__";
export const OTHER_ANSWER_MAX_LENGTH = 200;

export function isOtherAnswer(value: unknown): value is string {
  return typeof value === "string" && value.startsWith(OTHER_ANSWER_PREFIX);
}

/** What was typed after "Other: ". */
export function otherAnswerText(value: string): string {
  return value.slice(OTHER_ANSWER_PREFIX.length);
}

/** An option the catalogue itself calls "Other"; the form shows its own. */
function isOtherOption(option: { label: string }): boolean {
  return option.label.trim().toLowerCase() === "other";
}

export type ServiceDetailValue =
  | string
  | number
  | boolean
  | (string | number | boolean)[]
  | null;

export interface ServiceFormOption {
  value: string | number | boolean;
  label: string;
}

export interface ServiceFormField {
  key: string;
  label: string;
  type: string;
  required: boolean;
  options: ServiceFormOption[];
  /** A hint the backend supplies for the box; the form derives one if absent. */
  placeholder?: string;
  min?: number | string;
  max?: number | string;
  minLength?: number;
  maxLength?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formFieldRows(service: ServiceDto | undefined): unknown[] {
  if (!service) return [];
  const fields = (service as ServiceDto & { form_fields?: unknown }).form_fields;
  return Array.isArray(fields) ? fields : [];
}

function fieldOptions(value: unknown): ServiceFormOption[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((option): ServiceFormOption[] => {
    if (
      typeof option === "string" ||
      typeof option === "number" ||
      typeof option === "boolean"
    ) {
      return [{ value: option, label: String(option) }];
    }

    if (!isRecord(option)) return [];
    const optionValue = Object.prototype.hasOwnProperty.call(option, "value")
      ? option.value
      : option.key;
    if (
      typeof optionValue !== "string" &&
      typeof optionValue !== "number" &&
      typeof optionValue !== "boolean"
    ) {
      return [];
    }
    const label = option.label ?? option.name;
    return [
      {
        value: optionValue,
        label:
          typeof label === "string" && label.trim()
            ? label
            : String(optionValue),
      },
    ];
  });
}

function optionalNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function optionalLength(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : undefined;
}

export function getServiceFormFields(
  service: ServiceDto | undefined
): ServiceFormField[] {
  return formFieldRows(service).flatMap((rawField): ServiceFormField[] => {
    if (!isRecord(rawField)) return [];
    const key = ["key", "name", "id"]
      .map((candidate) => rawField[candidate])
      .find(
        (value): value is string =>
          typeof value === "string" && Boolean(value.trim())
      )
      ?.trim();
    if (!key) return [];
    const rawLabel = rawField.label;
    return [
      {
        key,
        label:
          typeof rawLabel === "string" && rawLabel.trim()
            ? rawLabel.trim()
            : key
                .replace(/_/g, " ")
                .toLowerCase()
                .replace(/^./, (letter) => letter.toUpperCase()),
        type:
          typeof rawField.type === "string" && rawField.type.trim()
            ? rawField.type.trim().toLowerCase()
            : "text",
        required:
          rawField.required === undefined ? true : Boolean(rawField.required),
        options: fieldOptions(rawField.options),
        placeholder:
          typeof rawField.placeholder === "string" && rawField.placeholder.trim()
            ? rawField.placeholder.trim()
            : undefined,
        min:
          optionalNumber(rawField.min ?? rawField.minimum) ??
          (typeof (rawField.min ?? rawField.minimum) === "string"
            ? String(rawField.min ?? rawField.minimum)
            : undefined),
        max:
          optionalNumber(rawField.max ?? rawField.maximum) ??
          (typeof (rawField.max ?? rawField.maximum) === "string"
            ? String(rawField.max ?? rawField.maximum)
            : undefined),
        minLength: optionalLength(rawField.min_length ?? rawField.minLength),
        maxLength: optionalLength(rawField.max_length ?? rawField.maxLength),
      },
    ];
  });
}

/**
 * An answer as the review pop-up reads it back: a choice shows its label,
 * a list is joined, and true or false read as Yes or No. Empty when unanswered.
 */
/**
 * The choices a dropdown or tick-list lists. The catalogue's own "Other" is
 * left out because every question gets one "Other" that opens a text box.
 */
export function choiceOptions(field: ServiceFormField): ServiceFormOption[] {
  return field.options.filter((option) => !isOtherOption(option));
}

export function formatServiceAnswer(
  field: ServiceFormField,
  value: ServiceDetailValue | undefined
): string {
  if (value === undefined || value === null || value === "") return "";
  const labelOf = (item: string | number | boolean) =>
    field.options.find((option) => String(option.value) === String(item))
      ?.label ?? String(item);
  if (Array.isArray(value)) return value.map(labelOf).join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return labelOf(value);
}

/**
 * Splits a service's questions into pages so no step needs scrolling. A long
 * answer box counts as two questions; a page holds at most `maxWeight`.
 */
export function paginateServiceFields(
  fields: ServiceFormField[],
  maxWeight = 3
): ServiceFormField[][] {
  const pages: ServiceFormField[][] = [];
  let page: ServiceFormField[] = [];
  let weight = 0;
  for (const field of fields) {
    const size = field.type === "textarea" ? 2 : 1;
    if (page.length > 0 && weight + size > maxWeight) {
      pages.push(page);
      page = [];
      weight = 0;
    }
    page.push(field);
    weight += size;
  }
  if (page.length > 0) pages.push(page);
  return pages;
}

function isMissing(value: ServiceDetailValue | undefined): boolean {
  return (
    value === undefined ||
    value === null ||
    value === false ||
    (typeof value === "string" && value.trim() === "") ||
    (Array.isArray(value) && value.length === 0)
  );
}

function optionMatches(
  field: ServiceFormField,
  value: ServiceDetailValue
): boolean {
  return field.options.some((option) => String(option.value) === String(value));
}

export function collectServiceFieldErrors(
  fields: ServiceFormField[],
  values: Record<string, ServiceDetailValue>
): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const field of fields) {
    const value = values[field.key];
    if (field.required && isMissing(value)) {
      errors[field.key] = `${field.label} is required.`;
      continue;
    }
    if (isMissing(value)) continue;

    const typedOther = (item: unknown) =>
      isOtherAnswer(item) && otherAnswerText(item).trim() !== "";
    const emptyOther = (item: unknown) =>
      isOtherAnswer(item) && otherAnswerText(item).trim() === "";

    if (["select", "dropdown"].includes(field.type) && emptyOther(value)) {
      errors[field.key] = `Type your answer for "Other" in ${field.label}.`;
      continue;
    }
    if (
      ["multiselect", "multi-select", "checkboxes"].includes(field.type) &&
      Array.isArray(value) &&
      value.some(emptyOther)
    ) {
      errors[field.key] = `Type your answer for "Other" in ${field.label}.`;
      continue;
    }
    if (
      ["select", "dropdown", "radio"].includes(field.type) &&
      field.options.length > 0 &&
      !optionMatches(field, value) &&
      !(field.type !== "radio" && typedOther(value))
    ) {
      errors[field.key] = `${field.label} must be one of the available options.`;
      continue;
    }
    if (
      ["multiselect", "multi-select", "checkboxes"].includes(field.type) &&
      (!Array.isArray(value) ||
        (field.options.length > 0 &&
          value.some((item) => !optionMatches(field, item) && !typedOther(item))))
    ) {
      errors[field.key] = `${field.label} contains an unavailable option.`;
      continue;
    }

    if (["number", "integer", "decimal", "currency"].includes(field.type)) {
      const number = typeof value === "number" ? value : Number(value);
      if (!Number.isFinite(number)) {
        errors[field.key] = `${field.label} must be a number.`;
      } else if (field.min !== undefined && number < Number(field.min)) {
        errors[field.key] = `${field.label} must be at least ${field.min}.`;
      } else if (field.max !== undefined && number > Number(field.max)) {
        errors[field.key] = `${field.label} must be at most ${field.max}.`;
      } else if (field.type === "integer" && !Number.isInteger(number)) {
        errors[field.key] = `${field.label} must be a whole number.`;
      }
      continue;
    }

    if (["date", "datetime", "datetime-local"].includes(field.type)) {
      if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
        errors[field.key] = `${field.label} must be a valid date.`;
      }
      continue;
    }

    if (typeof value === "string") {
      if (
        field.minLength !== undefined &&
        value.trim().length < field.minLength
      ) {
        errors[field.key] =
          `${field.label} must be at least ${field.minLength} characters.`;
      } else if (
        field.maxLength !== undefined &&
        value.trim().length > field.maxLength
      ) {
        errors[field.key] =
          `${field.label} must be at most ${field.maxLength} characters.`;
      } else if (field.type === "email" && !value.includes("@")) {
        errors[field.key] = `Enter a valid email address for ${field.label}.`;
      }
    }
  }

  return errors;
}

export function serviceFieldInputType(type: string): string {
  if (
    [
      "email",
      "tel",
      "phone",
      "url",
      "number",
      "integer",
      "decimal",
      "currency",
      "date",
      "datetime-local",
    ].includes(type)
  ) {
    if (type === "phone") return "tel";
    if (["integer", "decimal", "currency"].includes(type)) return "number";
    return type;
  }
  if (type === "datetime") return "datetime-local";
  return "text";
}

export function serviceFieldValue(
  field: ServiceFormField,
  rawValue: string
): ServiceDetailValue | undefined {
  if (rawValue === "") return undefined;
  if (["number", "integer", "decimal", "currency"].includes(field.type)) {
    const value = Number(rawValue);
    return Number.isFinite(value) ? value : rawValue;
  }
  if (["select", "dropdown", "radio"].includes(field.type)) {
    return field.options.find((option) => String(option.value) === rawValue)
      ?.value ?? rawValue;
  }
  if (["multiselect", "multi-select", "checkboxes"].includes(field.type)) {
    const values = rawValue
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    return values.length > 0 ? values : undefined;
  }
  return rawValue;
}

/** The same start and end pairs the server reads (WINDOW_KEYS). */
const WINDOW_KEYS = [
  ["needed_from", "return_by"],
  ["start", "end"],
  ["from", "until"],
  ["departure", "return"],
] as const;

/** An error under each end time that is not after its start. */
export function collectWindowErrors(
  fields: ServiceFormField[],
  answers: Record<string, unknown>
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const [startKey, endKey] of WINDOW_KEYS) {
    const end = fields.find((field) => field.key === endKey);
    if (!end || !["datetime", "datetime-local"].includes(end.type)) continue;
    const from = Date.parse(String(answers[startKey] ?? ""));
    const until = Date.parse(String(answers[endKey] ?? ""));
    if (until <= from) {
      errors[endKey] = "This must be after the start time. Check AM and PM.";
    }
  }
  return errors;
}
