import { REPORT_FIELD_COUNT, type ReportPart } from '../../../pages/PublicReport/constants';

interface ProgressBarProps {
  part: ReportPart;
  /** How many of the five required details are filled in. */
  filled: number;
  /** Fades the bar away once every detail is in; used from part 2 onwards. */
  gone?: boolean;
}

/**
 * The single progress line under the form heading. It fills navy-to-blue during
 * part 1, blue-to-gold during part 2 and green once nothing is missing.
 */
export function ProgressBar({ part, filled, gone = false }: ProgressBarProps) {
  const percent = Math.round((filled / REPORT_FIELD_COUNT) * 100);
  const tone = percent >= 100 ? 'full' : part === 2 ? 'p2' : 'p1';

  return (
    <div
      className={gone ? 'pr-pbar pr-pbar-gone' : 'pr-pbar'}
      role="progressbar"
      aria-label="Form progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <div className="pr-pbar-top">
        <span>
          Part {part} of 2 · {filled} of {REPORT_FIELD_COUNT} fields complete
        </span>
        <b>{percent}%</b>
      </div>
      <div className="pr-pbar-track">
        <span
          className={`pr-pbar-fill pr-pbar-${tone}`}
          style={{ width: `${percent}%` }}
        />
        <span className="pr-pbar-mid" aria-hidden="true" />
      </div>
    </div>
  );
}
