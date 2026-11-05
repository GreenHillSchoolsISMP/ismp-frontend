import type { ReportPart } from '../../../pages/PublicReport/constants';

interface ProgressBarProps {
  part: ReportPart;
  /** How many of the required details are valid. */
  filled: number;
  /** How many required details the form asks for, altogether. */
  total: number;
}

/**
 * The single progress line under the form heading. It fills navy-to-blue during
 * part 1, blue-to-gold during part 2 and green once nothing is missing.
 */
export function ProgressBar({ part, filled, total }: ProgressBarProps) {
  const percent = total > 0 ? Math.round((filled / total) * 100) : 0;
  const tone = percent >= 100 ? 'full' : part === 2 ? 'p2' : 'p1';

  return (
    <div
      className="pr-pbar"
      role="progressbar"
      aria-label="Form progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <div className="pr-pbar-top">
        <span>
          Part {part} of 2 · {filled} of {total} fields complete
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
