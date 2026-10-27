interface FieldErrorProps<Field extends string> {
  errors: Partial<Record<Field, string>>;
  field: Field;
  /** Kept apart per form so the two variants never share a message id. */
  idPrefix?: string;
}

/** Marks a field as invalid and points screen readers at its message. */
export function invalidProps<Field extends string>({
  errors,
  field,
  idPrefix = 'pr-e',
}: FieldErrorProps<Field>) {
  return errors[field]
    ? { 'aria-invalid': true, 'aria-describedby': `${idPrefix}-${field}` }
    : {};
}

/** The message under a field, or nothing while the field is fine. */
export function FieldError<Field extends string>({
  errors,
  field,
  idPrefix = 'pr-e',
}: FieldErrorProps<Field>) {
  const message = errors[field];
  if (!message) return null;
  return (
    <span className="pr-err" id={`${idPrefix}-${field}`}>
      {message}
    </span>
  );
}
