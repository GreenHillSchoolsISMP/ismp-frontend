import { ArrowRight, EyeOff, User } from 'lucide-react';
import { Modal } from './Modal';

interface ChoiceModalProps {
  /** The team the report goes to; its name is read out in the reason. */
  departmentName: string;
  /** True when this team accepts reports without a name and number. */
  allowAnonymous: boolean;
  /** True when "Stay anonymous" is the one picked. */
  anonymous: boolean;
  onModeChange: (anonymous: boolean) => void;
  /** Closes the pop-up and leaves the report exactly as it was. */
  onClose: () => void;
  /** Walks on with the choice that is picked. */
  onContinue: () => void;
}

/**
 * The first question after the form: does the person want the team to be able
 * to reach them? "Share my details" is the recommended answer and the one that
 * is picked for them; a team that does not take anonymous reports shows the
 * other option greyed out, with the reason under it.
 */
export function ChoiceModal({
  departmentName,
  allowAnonymous,
  anonymous,
  onModeChange,
  onClose,
  onContinue,
}: ChoiceModalProps) {
  return (
    <Modal
      labelledBy="pr-choice-t"
      describedBy="pr-choice-d"
      dismissible
      onClose={onClose}
      autoFocusSelector=".pr-opt2 input:checked"
    >
      <h2 id="pr-choice-t">How would you like to report?</h2>
      <p className="pr-sub" id="pr-choice-d">
        You can always follow your report with the ticket number.
      </p>

      <div className="pr-stack">
        <div className="pr-opt2" role="radiogroup" aria-label="Report type">
          <label>
            <input
              type="radio"
              name="pr-choice-mode"
              value="named"
              checked={!anonymous}
              onChange={() => onModeChange(false)}
            />
            <span>
              <b>
                <User className="pr-ico" aria-hidden="true" />
                Share my details
              </b>
              Recommended
            </span>
          </label>
          <label>
            <input
              type="radio"
              name="pr-choice-mode"
              value="anon"
              checked={anonymous}
              disabled={!allowAnonymous}
              aria-describedby={allowAnonymous ? undefined : 'pr-choice-why'}
              onChange={() => onModeChange(true)}
            />
            <span>
              <b>
                <EyeOff className="pr-ico" aria-hidden="true" />
                Stay anonymous
              </b>
              No name or number
            </span>
          </label>
        </div>

        {allowAnonymous ? null : (
          <p className="pr-notice pr-notice-info" id="pr-choice-why">
            <EyeOff className="pr-ico" aria-hidden="true" />
            <span>
              Anonymous reports aren’t available for {departmentName}.
            </span>
          </p>
        )}
      </div>

      <div className="pr-acts">
        <button type="button" className="pr-btn pr-btn-line" onClick={onClose}>
          Back
        </button>
        <button
          type="button"
          className="pr-btn pr-btn-navy"
          onClick={onContinue}
        >
          Continue
          <span className="pr-arrow">
            <ArrowRight className="pr-ico" aria-hidden="true" />
          </span>
        </button>
      </div>
    </Modal>
  );
}
