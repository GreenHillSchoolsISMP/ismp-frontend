import { Camera, X } from 'lucide-react';
import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { useAttachmentRules } from '../../../hooks/useAttachmentRules';
import {
  checkNewAttachments,
  describeAcceptedTypes,
  photoRules,
  totalSizeMb,
} from '../../../utils/attachmentRules';
import { PhotoThumb } from './PhotoThumb';
import { shouldShrink, shrinkPhoto } from '../../../utils/shrinkPhoto';

interface AttachmentUploadProps {
  files: readonly File[];
  onChange: (files: File[]) => void;
  /** A rejection the server sent back for these files, shown under the box. */
  serverError?: string | null;
  /** Called when a pick or a removal happens, so the form can drop that message. */
  onDismissError?: () => void;
  /** Only photos are taken: documents are turned away before sending. */
  photosOnly?: boolean;
}

/**
 * The optional photos and attachments area, shared by the staff and the public
 * form. It shows the types and limits the backend accepts
 * (`GET /attachments/rules/`), checks new picks against them before sending,
 * and lists what is attached with a way to take it off again.
 */
export function AttachmentUpload({
  files,
  onChange,
  serverError,
  onDismissError,
  photosOnly = false,
}: AttachmentUploadProps) {
  const loaded = useAttachmentRules();
  const { isLoading, isError, refetch } = loaded;
  const rules =
    loaded.rules && photosOnly ? photoRules(loaded.rules) : loaded.rules;
  /** What the last pick was turned down for; the server's message sits below it. */
  const [pickError, setPickError] = useState<string | null>(null);
  const error = pickError ?? serverError ?? null;

  const add = (event: ChangeEvent<HTMLInputElement>) => {
    if (!rules) {
      event.target.value = '';
      return;
    }
    const picked = Array.from(event.target.files ?? []);
    const { files: accepted, error: message } = checkNewAttachments(
      [...files],
      picked,
      rules
    );

    setPickError(message);
    onDismissError?.();
    // Clear the native input so the same file can be re-selected after removal.
    event.target.value = '';
    if (accepted.length === 0) return;

    // A large phone photo is shrunk first so it uploads quickly; anything else
    // is attached at once, exactly as picked.
    if (!accepted.some(shouldShrink)) {
      onChange([...files, ...accepted]);
      return;
    }
    const before = [...files];
    void Promise.all(accepted.map(shrinkPhoto)).then((shrunk) =>
      onChange([...before, ...shrunk])
    );
  };

  const remove = (index: number) => {
    onChange(files.filter((_, i) => i !== index));
    setPickError(null);
    onDismissError?.();
  };

  return (
    <div className="form-group">
      <label htmlFor="attachments" className="form-label">
        {photosOnly ? 'Photos' : 'Photos / Attachments'}
      </label>
      <div className="file-upload-box">
        <input
          id="attachments"
          type="file"
          multiple
          accept={rules?.accept}
          disabled={!rules}
          onChange={add}
          className="file-upload-input"
          title={photosOnly ? 'Add photos' : 'Add photos or files'}
          aria-describedby={rules ? "file-upload-hint" : undefined}
          data-testid="file-upload-input"
        />
        <div className="file-upload-icon-wrapper" data-testid="file-upload-icon">
          <Camera size={24} aria-hidden="true" />
        </div>
        <div className="file-upload-copy">
          {rules ? (
            <>
              <p className="file-upload-title">
                {photosOnly ? 'Tap to add photos' : 'Tap to add photos or attachments'}
              </p>
              <p className="file-upload-subtitle" id="file-upload-hint">
                {photosOnly ? 'Accepted photos' : 'Accepted files'}: {describeAcceptedTypes(rules)}. Up to{" "}
                {rules.max_attachments} files, {totalSizeMb(rules)} MB combined.
              </p>
            </>
          ) : isLoading ? (
            <p className="file-upload-subtitle" role="status">
              Loading attachment rules…
            </p>
          ) : null}
          {isError && (
            <div className="form-load-error" role="alert">
              <p>Attachment rules are unavailable. Please try again.</p>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={refetch}
              >
                Try again
              </button>
            </div>
          )}
          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}
          {files.length > 0 && (
            <p className="file-upload-success" role="status">
              {files.length === 1
                ? photosOnly
                  ? '1 photo attached successfully'
                  : '1 file attached successfully'
                : photosOnly
                  ? `${files.length} photos attached successfully`
                  : `${files.length} files attached successfully`}
            </p>
          )}
        </div>
      </div>
      {files.length > 0 && (
        <ul className="file-upload-list" data-testid="file-upload-list">
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`} className="file-upload-item">
              <PhotoThumb file={file} openable />
              <span className="file-upload-item__name" title={file.name}>
                {file.name}
              </span>
              <button
                type="button"
                className="file-upload-remove"
                onClick={() => remove(index)}
                aria-label={`Remove ${file.name}`}
                title={`Remove ${file.name}`}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
