import { ArrowRight, Check } from 'lucide-react';
import { Modal } from './Modal';

interface FormCompleteModalProps {
  /** Closes the pop-up and leaves every answer where it was. */
  onReview: () => void;
  /** Carries on to the contact details. */
  onSubmit: () => void;
}

/**
 * The small "Form completed successfully" pop-up. It is the last chance to
 * look over the answers before the report leaves the browser.
 */
export function FormCompleteModal({
  onReview,
  onSubmit,
}: FormCompleteModalProps) {
  return (
    <Modal
      labelledBy="pr-m-t"
      describedBy="pr-m-d"
      small
      dismissible
      onClose={onReview}
      autoFocusSelector=".pr-btn-navy"
    >
      <span className="pr-done-ico pr-done-ico-green">
        <Check className="pr-ico" aria-hidden="true" />
      </span>

      <h2 id="pr-m-t">Form completed successfully</h2>
      <p className="pr-sub" id="pr-m-d">
        All the required details are filled in. You can submit your report now.
      </p>

      <div className="pr-acts">
        <button type="button" className="pr-btn pr-btn-line" onClick={onReview}>
          Review
        </button>
        <button type="button" className="pr-btn pr-btn-navy" onClick={onSubmit}>
          Submit
          <span className="pr-arrow">
            <ArrowRight className="pr-ico" aria-hidden="true" />
          </span>
        </button>
      </div>
    </Modal>
  );
}
