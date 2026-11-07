import { useState } from 'react';
import { ArrowRight, Check, Copy, Mail } from 'lucide-react';
import type { PublicReportReceipt } from '../../../../api/publicReport';
import { Modal } from './Modal';

interface ReportSentModalProps {
  receipt: PublicReportReceipt;
  /** Shown when the server did not name the team itself. */
  departmentName: string;
  /** The address the reporter gave, if any: offers to mail them the details. */
  email?: string;
  /** Clears the form and returns to the start of the page. */
  onDone: () => void;
  /** Absent until the tracking screen exists. */
  onTrack?: () => void;
}

/**
 * The last thing a person sees: their report is safely with the team, plus
 * whatever is needed to follow it up. A tracking code is shown only when the
 * backend mints one; until then the ticket number is the handle.
 */
export function ReportSentModal({
  receipt,
  departmentName,
  email,
  onDone,
  onTrack,
}: ReportSentModalProps) {
  const [copied, setCopied] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState<string | null>(null);

  const copy = async (value: string) => {
    setCopied(null);
    setCopyFailed(null);
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
    } catch {
      setCopyFailed(value);
    }
  };

  const team = receipt.departmentName ?? departmentName;
  const trackingCode = receipt.trackingCode;

  const address = email?.trim();
  const mailto = address
    ? `mailto:${encodeURIComponent(address).replace(/%40/g, '@')}?subject=${encodeURIComponent(
        `Your GreenHill report ${receipt.ticketNumber}`
      )}&body=${encodeURIComponent(
        `Ticket number: ${receipt.ticketNumber}` +
          (trackingCode ? `
Tracking code: ${trackingCode}` : '') +
          `

Keep this to follow your report.`
      )}`
    : null;

  let note: string;
  if (receipt.anonymous && trackingCode) {
    note =
      'Keep both the ticket number and the tracking code safe. You need both to track your report.';
  } else if (trackingCode) {
    note = 'Keep this code safe. It’s the only way to track your report.';
  } else if (receipt.anonymous) {
    note =
      'Keep this ticket number safe. It’s the only way to track your report.';
  } else {
    note = 'Keep this ticket number to track your report.';
  }

  return (
    <Modal labelledBy="pr-m-t" describedBy="pr-m-d" autoFocusSelector=".pr-copy">
      <span className="pr-done-ico pr-done-ico-green">
        <Check className="pr-ico" aria-hidden="true" />
      </span>
      <h2 id="pr-m-t">Report sent</h2>
      <p className="pr-sub" id="pr-m-d">
        Thank you. The {team} team has your report.
      </p>

      <div className="pr-refbox">
        <span>
          <span className="pr-refbox-label">Ticket number</span>
          <b>{receipt.ticketNumber}</b>
        </span>
        <button
          type="button"
          className="pr-copy"
          onClick={() => copy(receipt.ticketNumber)}
          aria-label={`Copy ticket number ${receipt.ticketNumber}`}
        >
          <Copy className="pr-ico" aria-hidden="true" />
          Copy
        </button>
      </div>

      {receipt.anonymous && !trackingCode ? (
        <div className="pr-refbox">
          <span>
            <span className="pr-refbox-label">Tracking code</span>
            <b>Not issued yet</b>
          </span>
        </div>
      ) : null}

      {trackingCode ? (
        <div className="pr-refbox">
          <span>
            <span className="pr-refbox-label">Tracking code</span>
            <b>{trackingCode}</b>
          </span>
          <button
            type="button"
            className="pr-copy"
            onClick={() => copy(trackingCode)}
            aria-label={`Copy tracking code ${trackingCode}`}
          >
            <Copy className="pr-ico" aria-hidden="true" />
            Copy
          </button>
        </div>
      ) : null}

      <p className="pr-sent-note">{note}</p>

      {receipt.emailSent && address ? (
        <p className="pr-sent-note" role="status">
          We’ve emailed these details to {address}.
        </p>
      ) : null}

      {mailto && !receipt.emailSent ? (
        <a className="pr-btn pr-btn-line pr-sent-mail" href={mailto}>
          <Mail className="pr-ico" aria-hidden="true" />
          Email these details to {address}
        </a>
      ) : null}

      <p className="pr-sent-toast" role="status">
        {copied ? `${copied} copied.` : null}
        {copyFailed ? `Couldn’t copy. Please write down ${copyFailed}.` : null}
      </p>

      <div className="pr-acts">
        <button type="button" className="pr-btn pr-btn-line" onClick={onDone}>
          Done
        </button>
        {onTrack ? (
          <button
            type="button"
            className="pr-btn pr-btn-navy"
            onClick={onTrack}
          >
            Track this report
            <span className="pr-arrow">
              <ArrowRight className="pr-ico" aria-hidden="true" />
            </span>
          </button>
        ) : null}
      </div>
    </Modal>
  );
}
