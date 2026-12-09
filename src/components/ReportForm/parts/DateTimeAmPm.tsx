import { useRef } from "react";
import type { MouseEvent } from "react";
import { CalendarClock, X } from "lucide-react";
import { SelectField } from "./SelectField";
import "./parts.css";
import "./DateTimeAmPm.css";

/**
 * Pieces of a "YYYY-MM-DDTHH:mm" value (the format a date-time input uses and
 * the rest of the form already stores), read for a 12-hour clock.
 */
function split(value: string) {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!match) return { date: "", hour: "", minute: "", period: "" };
  const hour24 = Number(match[2]);
  return {
    date: match[1],
    hour: String(hour24 % 12 || 12),
    minute: match[3],
    period: hour24 >= 12 ? "PM" : "AM",
  };
}

function join(date: string, hour: string, minute: string, period: string) {
  let hour24 = Number(hour) % 12;
  if (period === "PM") hour24 += 12;
  return `${date}T${String(hour24).padStart(2, "0")}:${minute}`;
}

const HOURS = Array.from({ length: 12 }, (_, index) => String(index + 1));
const MINUTES = Array.from({ length: 12 }, (_, index) =>
  String(index * 5).padStart(2, "0")
);

/** What a date gets when it is picked before any time: 9:00 AM. */
const DEFAULT_TIME = { hour: "9", minute: "00", period: "AM" };

export interface DateTimeAmPmProps {
  /** Id of the date box, so a label can point at the field. */
  id: string;
  /** "YYYY-MM-DDTHH:mm", or "" when nothing is chosen. */
  value: string;
  onChange: (value: string) => void;
  /** Earliest value allowed, in the same format. */
  min?: string;
  /** What names the group for a screen reader. */
  groupLabel: string;
  invalid?: boolean;
  describedBy?: string;
  required?: boolean;
  /** Shows a button that empties the field (for an optional one). */
  clearable?: boolean;
}

/**
 * A date and a time with an explicit AM or PM. Browsers show a date-time
 * input in the computer's own clock style, which is often 24-hour, so people
 * cannot tell which half of the day they are choosing. This shows the time as
 * hour, minute and AM/PM, and hands back the same value as before.
 */
export function DateTimeAmPm({
  id,
  value,
  onChange,
  min,
  groupLabel,
  invalid = false,
  describedBy,
  required = false,
  clearable = false,
}: DateTimeAmPmProps) {
  const dateInputRef = useRef<HTMLInputElement>(null);
  const parts = split(value);
  const hasValue = parts.date !== "";
  // A minute that is not a multiple of five (a saved value) stays selectable.
  const minutes = MINUTES.includes(parts.minute) || !parts.minute
    ? MINUTES
    : [...MINUTES, parts.minute].sort();

  const change = (next: Partial<typeof parts>) => {
    const merged = { ...parts, ...next };
    if (!merged.date) {
      onChange("");
      return;
    }
    onChange(
      join(
        merged.date,
        merged.hour || DEFAULT_TIME.hour,
        merged.minute || DEFAULT_TIME.minute,
        merged.period || DEFAULT_TIME.period
      )
    );
  };

  const showDatePicker = () => {
    const input = dateInputRef.current;
    if (!input) return;
    if (typeof input.showPicker === "function") {
      input.showPicker();
    } else {
      input.focus();
    }
  };

  const handleDateWrapperClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target !== dateInputRef.current) showDatePicker();
  };

  return (
    <div className="dt-ampm" role="group" aria-label={groupLabel}>
      <div
        className="input-wrapper field-box dt-ampm__date"
        onClick={handleDateWrapperClick}
      >
        <span className="input-icon">
          <CalendarClock size={18} />
        </span>
        <input
          ref={dateInputRef}
          id={id}
          type="date"
          aria-label={`${groupLabel}: date`}
          value={parts.date}
          min={min ? min.slice(0, 10) : undefined}
          required={required}
          onChange={(event) => change({ date: event.target.value })}
          onClick={(event) => {
            if (typeof event.currentTarget.showPicker === "function") {
              event.preventDefault();
              event.currentTarget.showPicker();
            }
          }}
          className={`form-input ${invalid ? "has-error" : ""}`}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
        />
      </div>

      <div className="dt-ampm__time">
        <SelectField
          aria-label={`${groupLabel}: hour`}
          value={parts.hour}
          disabled={!hasValue}
          onChange={(event) => change({ hour: event.target.value })}
        >
          {!hasValue && <option value="">Hour</option>}
          {HOURS.map((hour) => (
            <option key={hour} value={hour}>
              {hour}
            </option>
          ))}
        </SelectField>
        <SelectField
          aria-label={`${groupLabel}: minute`}
          value={parts.minute}
          disabled={!hasValue}
          onChange={(event) => change({ minute: event.target.value })}
        >
          {!hasValue && <option value="">Min</option>}
          {minutes.map((minute) => (
            <option key={minute} value={minute}>
              {minute}
            </option>
          ))}
        </SelectField>
        <SelectField
          aria-label={`${groupLabel}: AM or PM`}
          value={parts.period}
          disabled={!hasValue}
          onChange={(event) => change({ period: event.target.value })}
        >
          {!hasValue && <option value="">AM/PM</option>}
          <option value="AM">AM</option>
          <option value="PM">PM</option>
        </SelectField>
        {clearable && hasValue && (
          <button
            type="button"
            className="dt-ampm__clear"
            aria-label={`Clear ${groupLabel}`}
            onClick={() => onChange("")}
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
