interface FieldErrorProps<Field extends string> {
  errors: Partial<Record<Field, string>>;
  field: Field;
}

/** Marks a field as invalid and points screen readers at its message. */
export function invalidProps<Field extends string>({
  errors,
  field,
}: FieldErrorProps<Field>) {
  return errors[field]
    ? { 'aria-invalid': true, 'aria-describedby': `pr-e-${field}` }
    : {};
}

/** The message under a field, or nothing while the field is fine. */
export function FieldError<Field extends string>({
  errors,
  field,
}: FieldErrorProps<Field>) {
  const message = errors[field];
  if (!message) return null;
  return (
    <span className="pr-err" id={`pr-e-${field}`}>
      {message}
    </span>
  );
}
