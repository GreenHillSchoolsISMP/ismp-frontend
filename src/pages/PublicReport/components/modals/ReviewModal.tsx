import { ArrowRight, FileText, EyeOff } from 'lucide-react';
import { Modal } from './Modal';
import { PhotoThumb } from '../../../../components/ReportForm/parts/PhotoThumb';

export interface ReviewRow {
  label: string;
  value: string;
}

export interface ReviewContact {
  name: string;
  phone: string;
  email: string;
  role: string;
  /** True when the box agreeing to be contacted was ticked. */
  consent: boolean;
}

interface ReviewModalProps {
  /** Part 1: the team, the category, the kind of problem and the campus. */
  partOne: readonly ReviewRow[];
  /** Part 2: the title, the place and what happened. */
  partTwo: readonly ReviewRow[];
  /** The attachments by file name, in the order they were added. */
  attachments: readonly string[];
  /** The same attachments as files, so photos can be shown and opened. */
  attachmentFiles?: readonly File[];
  /** True when the report leaves without a name, phone or email. */
  anonymous: boolean;
  /** Who is reporting, when they chose to share their details. */
  contact: ReviewContact | null;
  /** True while the report is on its way, so nothing can be pressed twice. */
  sending: boolean;
  /** What the server said when the last attempt failed. */
  error?: string | null;
  onSubmit: () => void;
  /** Closes every pop-up and goes back to the form, with everything kept. */
  onEdit: () => void;
  /** Closes this pop-up and goes back to where the person came from. */
  onCancel: () => void;
}

function Rows({ rows }: { rows: readonly ReviewRow[] }) {
  return (
    <dl className="pr-review-list">
      {rows.map((row) => (
        <div className="pr-review-row" key={row.label}>
          <dt>{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Everything the person entered, read once more before it is sent. Nothing in
 * here can be typed in: "Edit" goes back to the form, "Cancel" goes back to the
 * pop-up that opened this one, and "Submit" sends the report.
 */
export function ReviewModal({
  partOne,
  partTwo,
  attachments,
  attachmentFiles,
  anonymous,
  contact,
  sending,
  error,
  onSubmit,
  onEdit,
  onCancel,
}: ReviewModalProps) {
  return (
    <Modal
      labelledBy="pr-review-t"
      describedBy="pr-review-d"
      dismissible
      onClose={onCancel}
      className="pr-modal-review"
    >
      <h2 id="pr-review-t">Review your report</h2>
      <p className="pr-sub" id="pr-review-d">
        Check everything below. You can still change it before it is sent.
      </p>

      <div className="pr-stack">
        <section className="pr-review" aria-labelledby="pr-review-1">
          <h3 id="pr-review-1">Part 1</h3>
          <Rows rows={partOne} />
        </section>

        <section className="pr-review" aria-labelledby="pr-review-2">
          <h3 id="pr-review-2">Part 2</h3>
          <Rows rows={partTwo} />
          <div className="pr-review-row">
            <span className="pr-review-key">
              <FileText className="pr-ico" aria-hidden="true" />
              Attachments
            </span>
            {attachmentFiles && attachmentFiles.some((file) => file.type.startsWith('image/')) ? (
              <ul className="pr-review-photos" aria-label="Attached photos">
                {attachmentFiles.map((file, index) => (
                  <li key={`${file.name}-${index}`} className="pr-review-photo">
                    <PhotoThumb file={file} openable className="photo-thumb--large" />
                    <span className="pr-review-photo-name" title={file.name}>
                      {file.name}
                    </span>
                  </li>
                ))}
              </ul>
            ) : attachments.length > 0 ? (
              <ul className="pr-review-files">
                {attachments.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            ) : (
              <span className="pr-review-none">None</span>
            )}
          </div>
        </section>

        <section className="pr-review" aria-labelledby="pr-review-3">
          <h3 id="pr-review-3">Who is reporting</h3>
          {anonymous || !contact ? (
            <p className="pr-notice pr-notice-info">
              <EyeOff className="pr-ico" aria-hidden="true" />
              <span>
                Staying anonymous. No name, phone or email is sent with the
                report.
              </span>
            </p>
          ) : (
            <Rows
              rows={[
                { label: 'Name', value: contact.name },
                { label: 'Phone', value: contact.phone },
                { label: 'Email', value: contact.email || 'Not given' },
                { label: 'I am a', value: contact.role },
                {
                  label: 'Consent',
                  value: contact.consent
                    ? 'Agreed to be contacted'
                    : 'Not agreed',
                },
              ]}
            />
          )}
        </section>
      </div>

      {error ? (
        <p className="pr-notice pr-notice-bad" role="alert">
          {error}
        </p>
      ) : null}

      <div className="pr-acts pr-acts-review">
        <button
          type="button"
          className="pr-btn pr-btn-line"
          onClick={onEdit}
          disabled={sending}
        >
          Edit
        </button>
        <button
          type="button"
          className="pr-btn pr-btn-line"
          onClick={onCancel}
          disabled={sending}
        >
          Cancel
        </button>
        <button
          type="button"
          className="pr-btn pr-btn-navy"
          onClick={onSubmit}
          disabled={sending}
        >
          {sending ? (
            'Sending…'
          ) : (
            <>
              {error ? 'Try again' : 'Submit'}
              <span className="pr-arrow">
                <ArrowRight className="pr-ico" aria-hidden="true" />
              </span>
            </>
          )}
        </button>
      </div>
    </Modal>
  );
}
