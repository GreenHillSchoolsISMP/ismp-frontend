import { useEffect, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { PART1_NOTICE_SECONDS } from '../../../pages/PublicReport/constants';

interface PartOneNoticeProps {
  /** Called once the countdown reaches zero. */
  onDone: () => void;
}

/**
 * Tells the person part 1 is done and that part 2 is about to open. It has no
 * buttons: the ring in the corner is the only way out, so nobody can skip the
 * rest of the form by accident.
 */
export function PartOneNotice({ onDone }: PartOneNoticeProps) {
  const [secondsLeft, setSecondsLeft] = useState(PART1_NOTICE_SECONDS);

  useEffect(() => {
    if (secondsLeft <= 0) {
      onDone();
      return;
    }

    const timer = window.setTimeout(
      () => setSecondsLeft((value) => value - 1),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [secondsLeft, onDone]);

  const ringOffset = 100 - (secondsLeft / PART1_NOTICE_SECONDS) * 100;

  return (
    <>
      <span
        className="pr-timer"
        aria-hidden="true"
        data-seconds-left={secondsLeft}
      >
        <svg viewBox="0 0 36 36" focusable="false">
          <circle className="pr-tr-bg" cx="18" cy="18" r="15.9" />
          <circle
            className="pr-tr-fg"
            cx="18"
            cy="18"
            r="15.9"
            style={{ strokeDashoffset: ringOffset }}
          />
        </svg>
        <b>{secondsLeft}</b>
      </span>

      <span className="pr-done-ico pr-done-ico-blue">
        <ClipboardList className="pr-ico" aria-hidden="true" />
      </span>

      <h2 id="pr-m-t">Part 1 complete</h2>
      <p className="pr-sub" id="pr-m-d">
        Thank you. Kindly also fill in the remaining fields in part 2: when it
        happened and what happened. You can add photos or files there too.
        <span className="sr-only">
          {' '}
          Part 2 opens automatically in {PART1_NOTICE_SECONDS} seconds.
        </span>
      </p>
    </>
  );
}
