import { Check } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { FormStep } from '../validation';

export interface StepInfo {
  label: string;
  icon: LucideIcon;
}

interface FormStepperProps {
  steps: readonly StepInfo[];
  current: FormStep;
  /** Jumps back to a step that is already done. */
  onSelect: (step: FormStep) => void;
}

/**
 * The numbered trail at the top of a form. Finished steps show a tick and can
 * be pressed to go back; the current step is lit; later ones wait their turn.
 */
export function FormStepper({ steps, current, onSelect }: FormStepperProps) {
  return (
    <nav className="fs" aria-label="Form steps">
      <ol className="fs-list">
        {steps.map(({ label, icon: Icon }, index) => {
          const number = (index + 1) as FormStep;
          const state =
            number < current ? 'done' : number === current ? 'current' : 'todo';
          const body = (
            <>
              <span className="fs-dot" aria-hidden="true">
                {state === 'done' ? (
                  <Check size={16} strokeWidth={3} />
                ) : (
                  <Icon size={16} />
                )}
              </span>
              <span className="fs-label">{label}</span>
            </>
          );

          return (
            <li
              key={label}
              className={`fs-item fs-${state}`}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              {state === 'done' ? (
                <button
                  type="button"
                  className="fs-btn-step"
                  onClick={() => onSelect(number)}
                  aria-label={`Step ${number}: ${label}, done. Go back to it`}
                >
                  {body}
                </button>
              ) : (
                <span className="fs-btn-step">{body}</span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="sr-only">
        Step {current} of {steps.length}
      </p>
    </nav>
  );
}
