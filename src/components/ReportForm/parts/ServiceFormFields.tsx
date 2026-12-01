import { useState } from "react";
import type { ChangeEvent } from "react";
import { useAttachmentRules } from "../../../hooks/useAttachmentRules";
import {
  checkNewAttachments,
  describeAcceptedTypes,
  totalSizeMb,
} from "../../../utils/attachmentRules";
import type {
  ServiceDetailValue,
  ServiceFormField,
} from "../serviceFields";
import {
  OTHER_ANSWER_MAX_LENGTH,
  OTHER_ANSWER_PREFIX,
  OTHER_OPTION_VALUE,
  choiceOptions,
  isOtherAnswer,
  otherAnswerText,
  serviceFieldInputType,
  serviceFieldValue,
} from "../serviceFields";
import { placeholderFor } from "../serviceFieldHints";
import { DateTimeAmPm } from "./DateTimeAmPm";

interface ServiceFormFieldsProps {
  fields: ServiceFormField[];
  values: Record<string, ServiceDetailValue>;
  errors: Record<string, string>;
  attachments: readonly File[];
  filesByField: Record<string, File>;
  onChange: (key: string, value: ServiceDetailValue | undefined) => void;
  onFileChange: (key: string, file: File | null) => void;
}

export function ServiceFormFields({
  fields,
  values,
  errors,
  attachments,
  filesByField,
  onChange,
  onFileChange,
}: ServiceFormFieldsProps) {
  const { rules, isLoading, isError, refetch } = useAttachmentRules();
  const [fileErrors, setFileErrors] = useState<Record<string, string>>({});

  if (fields.length === 0) return null;

  const setFileError = (key: string, message?: string) =>
    setFileErrors((previous) => {
      const next = { ...previous };
      if (message) next[key] = message;
      else delete next[key];
      return next;
    });

  const selectFile = (
    field: ServiceFormField,
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !rules) return;

    const previousFile = filesByField[field.key];
    const existing = attachments.filter((item) => item !== previousFile);
    const result = checkNewAttachments(existing, [file], rules);
    if (result.error || result.files.length === 0) {
      setFileError(field.key, result.error ?? "This file could not be accepted.");
      return;
    }

    setFileError(field.key);
    onFileChange(field.key, result.files[0]);
  };

  return (
    <>
      {fields.map((field) => {
        const id = `service-detail-${field.key}`;
        const error = errors[field.key] ?? fileErrors[field.key];
        const describedBy = error ? `staff-e-${id}` : undefined;
        const value = values[field.key];
        const invalid = Boolean(error);
        const className = `form-input${invalid ? " has-error" : ""}`;

        return (
          <div className="form-group" key={field.key}>
            <label
              id={`${id}-label`}
              htmlFor={id}
              className="form-label"
            >
              {field.label}
              {field.required && (
                <>
                  {" "}
                  <span className="required-asterisk">*</span>
                </>
              )}
            </label>

            {field.type === "textarea" ? (
              <textarea
                id={id}
                value={typeof value === "string" ? value : ""}
                onChange={(event) =>
                  onChange(
                    field.key,
                    serviceFieldValue(field, event.target.value)
                  )
                }
                minLength={field.minLength}
                maxLength={field.maxLength}
                placeholder={placeholderFor(field)}
                className={`form-textarea${invalid ? " has-error" : ""}`}
                aria-invalid={invalid}
                aria-describedby={describedBy}
              />
            ) : ["checkbox", "boolean", "switch"].includes(field.type) ? (
              <input
                id={id}
                type="checkbox"
                checked={value === true}
                onChange={(event) => onChange(field.key, event.target.checked)}
                aria-invalid={invalid}
                aria-describedby={describedBy}
              />
            ) : ["select", "dropdown"].includes(field.type) &&
              field.options.length > 0 ? (
              <>
                <select
                  id={id}
                  value={
                    isOtherAnswer(value)
                      ? OTHER_OPTION_VALUE
                      : value === undefined || value === null
                        ? ""
                        : String(value)
                  }
                  onChange={(event) => {
                    const chosen = event.target.value;
                    if (chosen === OTHER_OPTION_VALUE) {
                      // "Other" opens a box for the person's own answer.
                      onChange(field.key, OTHER_ANSWER_PREFIX);
                    } else {
                      onChange(
                        field.key,
                        chosen ? serviceFieldValue(field, chosen) : undefined
                      );
                    }
                  }}
                  className={className}
                  aria-invalid={invalid}
                  aria-describedby={describedBy}
                >
                  <option value="">Select an option</option>
                  {choiceOptions(field).map((option) => (
                    <option
                      key={String(option.value)}
                      value={String(option.value)}
                    >
                      {option.label}
                    </option>
                  ))}
                  <option value={OTHER_OPTION_VALUE}>Other</option>
                </select>
                {isOtherAnswer(value) && (
                  <input
                    id={`${id}-other`}
                    type="text"
                    value={otherAnswerText(value)}
                    onChange={(event) =>
                      onChange(
                        field.key,
                        OTHER_ANSWER_PREFIX + event.target.value
                      )
                    }
                    maxLength={OTHER_ANSWER_MAX_LENGTH}
                    placeholder="Type your answer"
                    aria-label={`${field.label}: type your answer`}
                    className={className}
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                  />
                )}
              </>
            ) : field.type === "radio" && field.options.length > 0 ? (
              <div role="radiogroup" aria-labelledby={`${id}-label`}>
                {field.options.map((option) => (
                  <label key={String(option.value)}>
                    <input
                      id={
                        String(option.value) ===
                        String(field.options[0]?.value)
                          ? id
                          : undefined
                      }
                      type="radio"
                      name={id}
                      value={String(option.value)}
                      checked={String(value ?? "") === String(option.value)}
                      onChange={() => onChange(field.key, option.value)}
                      aria-invalid={invalid}
                      aria-describedby={describedBy}
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            ) : ["multiselect", "multi-select", "checkboxes"].includes(
                field.type
              ) &&
              field.options.length > 0 ? (
              <div>
                {choiceOptions(field).map((option) => {
                  const selected = Array.isArray(value) ? value : [];
                  const checked = selected.some(
                    (item) => String(item) === String(option.value)
                  );
                  return (
                    <label key={String(option.value)}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          onChange(
                            field.key,
                            checked
                              ? selected.filter(
                                  (item) =>
                                    String(item) !== String(option.value)
                                )
                              : [...selected, option.value]
                          )
                        }
                        aria-invalid={invalid}
                        aria-describedby={describedBy}
                      />
                      {option.label}
                    </label>
                  );
                })}
                {(() => {
                  const selected = Array.isArray(value) ? value : [];
                  const typed = selected.find(isOtherAnswer);
                  const withoutOther = selected.filter(
                    (item) => !isOtherAnswer(item)
                  );
                  return (
                    <>
                      <label>
                        <input
                          type="checkbox"
                          checked={typed !== undefined}
                          onChange={() =>
                            onChange(
                              field.key,
                              typed !== undefined
                                ? withoutOther
                                : [...withoutOther, OTHER_ANSWER_PREFIX]
                            )
                          }
                          aria-invalid={invalid}
                          aria-describedby={describedBy}
                        />
                        Other
                      </label>
                      {typed !== undefined && (
                        <input
                          id={`${id}-other`}
                          type="text"
                          value={otherAnswerText(typed as string)}
                          onChange={(event) =>
                            onChange(field.key, [
                              ...withoutOther,
                              OTHER_ANSWER_PREFIX + event.target.value,
                            ])
                          }
                          maxLength={OTHER_ANSWER_MAX_LENGTH}
                          placeholder="Type your answer"
                          aria-label={`${field.label}: type your answer`}
                          className={className}
                          aria-invalid={invalid}
                          aria-describedby={describedBy}
                        />
                      )}
                    </>
                  );
                })()}
              </div>
            ) : ["file", "image", "attachment"].includes(field.type) ? (
              <>
                <input
                  id={id}
                  type="file"
                  accept={rules?.accept}
                  disabled={!rules}
                  onChange={(event) => selectFile(field, event)}
                  className={className}
                  aria-invalid={invalid}
                  aria-describedby={describedBy}
                />
                {isLoading && (
                  <p className="file-upload-subtitle" role="status">
                    Loading attachment rules…
                  </p>
                )}
                {isError && (
                  <div className="form-load-error" role="alert">
                    <p>Attachment rules are unavailable. Please try again.</p>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={refetch}
                    >
                      Try again
                    </button>
                  </div>
                )}
                {rules && (
                  <p className="file-upload-subtitle">
                    Accepted files: {describeAcceptedTypes(rules)}. Up to{" "}
                    {rules.max_attachments} files, {totalSizeMb(rules)} MB combined.
                  </p>
                )}
                {filesByField[field.key] && (
                  <p role="status">{filesByField[field.key].name}</p>
                )}
                {filesByField[field.key] && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      onFileChange(field.key, null);
                      setFileError(field.key);
                    }}
                  >
                    Remove file
                  </button>
                )}
              </>
            ) : ["datetime", "datetime-local"].includes(field.type) ? (
              <DateTimeAmPm
                id={id}
                groupLabel={field.label}
                value={typeof value === "string" ? value : ""}
                onChange={(next) => onChange(field.key, next || undefined)}
                invalid={invalid}
                describedBy={describedBy}
                required={field.required}
                clearable={!field.required}
              />
            ) : (
              <input
                id={id}
                type={serviceFieldInputType(field.type)}
                placeholder={placeholderFor(field)}
                value={
                  Array.isArray(value)
                    ? value.join(", ")
                    : typeof value === "string" || typeof value === "number"
                      ? value
                      : ""
                }
                onChange={(event) =>
                  onChange(
                    field.key,
                    serviceFieldValue(field, event.target.value)
                  )
                }
                min={field.min}
                max={field.max}
                minLength={field.minLength}
                maxLength={field.maxLength}
                step={
                  ["number", "decimal", "currency"].includes(field.type)
                    ? "any"
                    : field.type === "integer"
                      ? 1
                      : undefined
                }
                className={className}
                aria-invalid={invalid}
                aria-describedby={describedBy}
              />
            )}

            {error && (
              <p className="error-message" id={`staff-e-${id}`}>
                {error}
              </p>
            )}
          </div>
        );
      })}
    </>
  );
}
