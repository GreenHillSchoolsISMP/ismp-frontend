import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toApiError } from "../../api/client";
import {
  saveWorkDone,
  type CertificateWorkDoneRow,
  type StaffCertificate,
} from "../../api/certificates";

interface WorkDoneEditorProps {
  certificate: StaffCertificate;
  onSaved: (certificate: StaffCertificate) => void;
  onNotice: (message: string) => void;
}

/**
 * The work-done rows, editable only by the officer and only before signing.
 * The sheet below shows the same rows, so this is a plain list of inputs that
 * is saved as a whole: the API replaces every row at once.
 */
export function WorkDoneEditor({ certificate, onSaved, onNotice }: WorkDoneEditorProps) {
  const [rows, setRows] = useState<CertificateWorkDoneRow[]>(certificate.work_done);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // The rows belong to the certificate, so a reload (or a signature) replaces
  // whatever is in the editor.
  useEffect(() => {
    setRows(certificate.work_done);
  }, [certificate.certificate_no, certificate.work_done]);

  const change = (index: number, patch: Partial<CertificateWorkDoneRow>) => {
    setRows((current) =>
      current.map((row, position) => (position === index ? { ...row, ...patch } : row))
    );
  };

  const addRow = () =>
    setRows((current) => [...current, { description: "", quantity: "" }]);

  const removeRow = (index: number) =>
    setRows((current) => current.filter((_, position) => position !== index));

  const save = async () => {
    const usable = rows.filter((row) => row.description.trim());
    if (usable.length === 0) {
      setError("Add at least one row describing the work that was done.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const updated = await saveWorkDone(certificate.certificate_no, usable);
      onSaved(updated);
      onNotice("Work done saved.");
    } catch (caught) {
      setError(toApiError(caught).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="cert-editor no-print" aria-label="Edit the work done">
      <h2 className="cert-editor__title">Work done</h2>
      <p className="bk-hint">
        Describe what was done, one line at a time. Only the Action Officer may change
        this, and only before signing.
      </p>

      <div className="cert-editor__rows">
        {rows.map((row, index) => (
          <div className="cert-editor__row" key={index}>
            <label>
              <span>Work {index + 1}</span>
              <input
                type="text"
                value={row.description}
                onChange={(event) => change(index, { description: event.target.value })}
                placeholder="What was done"
              />
            </label>
            <label className="cert-editor__qty">
              <span>Quantity</span>
              <input
                type="text"
                value={row.quantity}
                onChange={(event) => change(index, { quantity: event.target.value })}
                placeholder="e.g. 2"
              />
            </label>
            <button
              type="button"
              className="bk-icon"
              aria-label={`Remove work ${index + 1}`}
              onClick={() => removeRow(index)}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </div>
        ))}
        {rows.length === 0 && <p className="bk-muted">No rows yet. Add the first one.</p>}
      </div>

      {error && (
        <p className="sign-error" role="alert">
          {error}
        </p>
      )}

      <div className="bk-actions">
        <button type="button" className="bk-btn" onClick={addRow}>
          <Plus size={15} aria-hidden="true" />
          Add row
        </button>
        <button
          type="button"
          className="bk-btn bk-btn--primary"
          onClick={save}
          disabled={busy}
        >
          {busy ? "Saving…" : "Save work done"}
        </button>
      </div>
    </section>
  );
}

export default WorkDoneEditor;
