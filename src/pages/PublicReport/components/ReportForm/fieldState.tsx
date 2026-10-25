import type { ReportErrors, ReportField } from '../../types';

interface FieldErrorProps {
  errors: ReportErrors;
  field: ReportField;
}

/** Marks a field as invalid and points screen readers at its message. */
export function invalidProps({ errors, field }: FieldErrorProps) {
  return errors[field]
    ? { 'aria-invalid': true, 'aria-describedby': `pr-e-${field}` }
    : {};
}

/** The message under a field, or nothing while the field is fine. */
export function FieldError({ errors, field }: FieldErrorProps) {
  const message = errors[field];
  if (!message) return null;
  return (
    <span className="pr-err" id={`pr-e-${field}`}>
      {message}
    </span>
  );
}
