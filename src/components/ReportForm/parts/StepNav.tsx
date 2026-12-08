import { ArrowLeft, ArrowRight, Send } from 'lucide-react';
import type { FormStep } from '../validation';

interface StepNavProps {
  step: FormStep;
  last: FormStep;
  onBack: () => void;
  onNext: () => void;
  submitLabel: string;
  submitting?: boolean;
  /** Id for the sending button, so the page can return focus to it. */
  submitId?: string;
  /** Stops going on, with the reason shown on hover (for example, a booking that is taken). */
  nextBlocked?: string;
}

/** Back on the left; Next, or the sending button on the last step, on the right. */
export function StepNav({
  step,
  last,
  onBack,
  onNext,
  submitLabel,
  submitting = false,
  submitId,
  nextBlocked,
}: StepNavProps) {
  return (
    <div className="fs-nav">
      <button
        type="button"
        className="fs-nav-btn fs-nav-back"
        onClick={onBack}
        disabled={step === 1}
      >
        <ArrowLeft size={18} aria-hidden="true" />
        Back
      </button>

      {step < last ? (
        <button
          type="button"
          className={`fs-nav-btn fs-nav-next${nextBlocked ? ' is-blocked' : ''}`}
          onClick={onNext}
          disabled={Boolean(nextBlocked)}
          title={nextBlocked || undefined}
        >
          Next
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      ) : (
        <button
          type="submit"
          id={submitId}
          className="fs-nav-btn fs-nav-next fs-nav-send"
          disabled={submitting}
        >
          {submitting ? 'Sending…' : submitLabel}
          <Send size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
