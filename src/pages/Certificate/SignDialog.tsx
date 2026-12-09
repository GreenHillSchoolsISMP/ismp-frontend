import { useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "../../components/Modal";
import { useOptionalUser } from "../../context/UserContext";
import { toApiError } from "../../api/client";
import {
  signCertificate,
  type CertificateSignatureMethod,
  type SignCertificateInput,
  type StaffCertificate,
} from "../../api/certificates";
import { SignaturePad } from "./SignaturePad";
import "./certificate.css";

/** The biggest image the API accepts for a signature. */
export const MAX_SIGNATURE_BYTES = 1024 * 1024;

const ACCEPTED_TYPES = ["image/png", "image/jpeg"];

type TabKey = CertificateSignatureMethod;

interface SignDialogProps {
  open: boolean;
  certificate: StaffCertificate;
  /** Which step the person is filling: their own is decided by the API. */
  as: "officer" | "supervisor" | "head";
  onClose: () => void;
  /** The certificate as it came back after signing. */
  onSigned: (certificate: StaffCertificate) => void;
}

/** Turns the pad's PNG data URL into the file the API expects. */
function dataUrlToBlob(dataUrl: string): Blob | null {
  const [, base64] = dataUrl.split(",");
  if (!base64) return null;
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return new Blob([bytes], { type: "image/png" });
  } catch {
    return null;
  }
}

/**
 * The one dialog that puts a signature on a certificate.
 *
 * Three ways to sign (draw, type, upload) then a tick that says the signer has
 * read the work above. The supervisor also records the review here, and may
 * send the work back instead, which needs a reason and no signature.
 */
export function SignDialog({ open, certificate, as, onClose, onSigned }: SignDialogProps) {
  const person = useOptionalUser();
  const ownName = person?.profile.fullName ?? person?.profile.username ?? "";

  const [tab, setTab] = useState<TabKey>("drawn");
  const [drawn, setDrawn] = useState<string | null>(null);
  const [typed, setTyped] = useState(ownName);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [comment, setComment] = useState(certificate.supervisor_review?.comment ?? "");
  const [satisfactory, setSatisfactory] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const previewUrl = useRef<string>("");

  // Each time the dialog opens it starts clean, so a second signature cannot
  // inherit the first one's picture.
  useEffect(() => {
    if (!open) return;
    setTab("drawn");
    setDrawn(null);
    setTyped(ownName);
    setFile(null);
    setFileError("");
    setConfirm(false);
    setComment(certificate.supervisor_review?.comment ?? "");
    setSatisfactory(true);
    setError("");
    setBusy(false);
  }, [open, certificate.certificate_no, certificate.supervisor_review?.comment, ownName]);

  useEffect(
    () => () => {
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    },
    []
  );

  const preview = useMemo(() => {
    if (!file) return "";
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = URL.createObjectURL(file);
    return previewUrl.current;
  }, [file]);

  const reviewer = as === "supervisor" || as === "head";
  const followUp = reviewer && !satisfactory;

  const hasSignature =
    (tab === "drawn" && Boolean(drawn)) ||
    (tab === "typed" && typed.trim().length > 0) ||
    (tab === "uploaded" && Boolean(file));

  // A return needs a reason and nothing else; a signature needs the tick, and
  // the supervisor and the head must also say something about the work.
  const hasComment = comment.trim().length > 0;
  const canSubmit = followUp ? hasComment : confirm && hasSignature && (!reviewer || hasComment);

  const chooseFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0] ?? null;
    setFileError("");
    if (!chosen) {
      setFile(null);
      return;
    }
    if (!ACCEPTED_TYPES.includes(chosen.type)) {
      setFile(null);
      setFileError("That file is not a PNG or JPEG picture. Choose a PNG or JPEG.");
      return;
    }
    if (chosen.size > MAX_SIGNATURE_BYTES) {
      setFile(null);
      setFileError("That picture is larger than 1 MB. Choose a smaller one.");
      return;
    }
    setFile(chosen);
  };

  const submit = async () => {
    if (!canSubmit || busy) return;
    setBusy(true);
    setError("");

    let image: Blob | null = null;
    let method: CertificateSignatureMethod = tab;
    let typedName = typed.trim();

    if (followUp) {
      // The API insists on a method and a name before it looks at the review,
      // then throws them away when the work goes back. Sending the supervisor's
      // own name keeps the request honest without asking for a signature.
      method = "typed";
      typedName = ownName || (as === "head" ? "Head of Department" : "Supervisor");
    } else if (tab === "drawn") {
      image = drawn ? dataUrlToBlob(drawn) : null;
    } else if (tab === "uploaded") {
      image = file;
    }

    const payload: SignCertificateInput = {
      method,
      typedName: method === "typed" ? typedName : undefined,
      image,
      confirm: true,
      comment: comment.trim() || undefined,
      satisfactory: reviewer ? satisfactory : undefined,
    };

    try {
      const updated = await signCertificate(certificate.certificate_no, payload);
      onSigned(updated);
    } catch (caught) {
      setError(toApiError(caught).message);
    } finally {
      setBusy(false);
    }
  };

  const tabs: { key: TabKey; label: string }[] = [
    { key: "drawn", label: "Draw" },
    { key: "typed", label: "Type" },
    { key: "uploaded", label: "Upload" },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        as === "officer"
          ? "Sign as the Action Officer"
          : as === "head"
            ? "Sign as Head of Department"
            : "Review and sign"
      }
      variant="center"
      panelClassName="bk-dialog"
      footer={
        <>
          <button type="button" className="bk-btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={`bk-btn ${followUp ? "bk-btn--danger" : "bk-btn--primary"}`}
            onClick={submit}
            disabled={!canSubmit || busy}
            data-testid="sign-submit"
          >
            {busy ? "Saving..." : followUp ? "Return for changes" : "Sign"}
          </button>
        </>
      }
    >
      <div className="sign-tabs" role="tablist" aria-label="How to sign">
        {tabs.map((entry) => (
          <button
            key={entry.key}
            type="button"
            role="tab"
            className="sign-tab"
            aria-selected={tab === entry.key}
            onClick={() => setTab(entry.key)}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {tab === "drawn" && (
        <SignaturePad onChange={setDrawn} />
      )}

      {tab === "typed" && (
        <div className="sign-field">
          <label>
            <span>Type your name</span>
            <input
              type="text"
              value={typed}
              maxLength={150}
              onChange={(event) => setTyped(event.target.value)}
              data-testid="sign-typed-name"
            />
          </label>
          <div className="sign-typed" data-testid="sign-typed-preview">
            {typed.trim() || "Your name in script"}
          </div>
        </div>
      )}

      {tab === "uploaded" && (
        <div className="sign-field">
          <label>
            <span>Upload a signature picture (PNG or JPEG, up to 1 MB)</span>
            <input
              type="file"
              accept="image/png,image/jpeg"
              onChange={chooseFile}
              data-testid="sign-upload"
            />
          </label>
          {fileError && (
            <p className="sign-error" role="alert">
              {fileError}
            </p>
          )}
          {preview && (
            <div className="sign-preview">
              <img src={preview} alt="The signature you chose" />
            </div>
          )}
        </div>
      )}

      {reviewer && (
        <>
          <div className="sign-field">
            <label>
              <span>Review comment (required)</span>
              <textarea
                rows={3}
                value={comment}
                maxLength={2000}
                onChange={(event) => setComment(event.target.value)}
                placeholder="How the work was left, or what still needs doing."
                data-testid="sign-comment"
              />
            </label>
          </div>
          <fieldset className="sign-choices">
            <legend>Review</legend>
            <label className="sign-choice">
              <input
                type="radio"
                name="sign-review"
                checked={satisfactory}
                onChange={() => setSatisfactory(true)}
              />
              Work completed satisfactorily
            </label>
            <label className="sign-choice">
              <input
                type="radio"
                name="sign-review"
                checked={!satisfactory}
                onChange={() => setSatisfactory(false)}
                data-testid="sign-needs-follow-up"
              />
              Needs follow-up
            </label>
          </fieldset>
        </>
      )}

      <label className="sign-confirm">
        <input
          type="checkbox"
          checked={confirm}
          onChange={(event) => setConfirm(event.target.checked)}
          data-testid="sign-confirm"
        />
        I confirm the work above
      </label>

      {followUp && (
        <p className="bk-hint">
          Say what needs following up, then return the certificate to the Action Officer to fix and
          re-sign.
        </p>
      )}

      {error && (
        <p className="sign-error" role="alert" data-testid="sign-error">
          {error}
        </p>
      )}
    </Modal>
  );
}

export default SignDialog;
