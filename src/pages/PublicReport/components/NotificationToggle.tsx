interface NotificationToggleProps {
  /** Also the id the label points at, so the whole row is clickable. */
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

/**
 * One switch on the notification settings card: the name, a line explaining it
 * and a real checkbox, so it works with a keyboard and a screen reader.
 */
export function NotificationToggle({
  id,
  label,
  hint,
  checked,
  disabled = false,
  onChange,
}: NotificationToggleProps) {
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;

  return (
    <label className="pr-tg" htmlFor={id}>
      <span>
        <b id={labelId}>{label}</b>
        <small id={hintId}>{hint}</small>
      </span>
      <span className="pr-switch">
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          aria-labelledby={labelId}
          aria-describedby={hintId}
          onChange={(event) => onChange(event.target.checked)}
        />
        <i aria-hidden="true" />
      </span>
    </label>
  );
}
