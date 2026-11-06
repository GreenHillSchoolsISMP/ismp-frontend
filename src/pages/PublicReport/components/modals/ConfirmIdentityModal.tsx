import { useState, type FormEvent } from 'react';
import { ArrowRight, EyeOff, Info, Phone, Shield, User } from 'lucide-react';
import {
  EMPTY_IDENTITY_DRAFT,
  identityFromDraft,
  validateIdentity,
  type IdentityDraft,
  type IdentityErrors,
  type IdentityField,
  type IdentityMode,
  type TrackIdentity,
} from '../../tracking';
import { FieldError, invalidProps } from '../../../../components/ReportForm/parts/fieldState';
import { Modal } from './Modal';

/**
 * What the pop-up says while the backend cannot check the details yet. It
 * promises the check and gives the way that works today, without ever
 * suggesting the answers were looked at.
 */
export const IDENTITY_SOON_NOTICE =
  'Coming soon: we’ll check these details to keep your report private. For now, you can track with your ticket number.';

interface ConfirmIdentityModalProps {
  /** True when the backend can check the details that are typed in. */
  connected: boolean;
  /** Which way of reporting the pop-up opens on. */
  initialMode?: IdentityMode;
  /** The answers passed the checks; they are how the report is looked up. */
  onConfirm: (identity: TrackIdentity) => void;
  /** "Skip and use my ticket number": on to the search without any details. */
  onSkip: () => void;
  /** Closes the pop-up; nothing is remembered. */
  onCancel: () => void;
}

/**
 * "Confirm it's you", so only the person who sent a report can read it. The
 * answers never leave the browser until the ticket search sends them, and
 * they are kept in memory only for this visit. While the check is not
 * connected the pop-up says so and everyone continues with a ticket number.
 */
export function ConfirmIdentityModal({
  connected,
  initialMode = 'named',
  onConfirm,
  onSkip,
  onCancel,
}: ConfirmIdentityModalProps) {
  const [draft, setDraft] = useState<IdentityDraft>({
    ...EMPTY_IDENTITY_DRAFT,
    mode: initialMode,
  });
  const [errors, setErrors] = useState<IdentityErrors>({});

  const setText = (field: 'name' | 'proof' | 'code', value: string) => {
    setDraft((current) => ({ ...current, [field]: value }));
    // The old complaint is about an answer that is gone.
    setErrors({});
  };

  const setMode = (mode: IdentityMode) => {
    setDraft((current) => ({ ...current, mode }));
    setErrors({});
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    // Nothing can check these details yet, so they are neither demanded nor
    // sent: continue straight to the ticket number search.
    if (!connected) {
      onSkip();
      return;
    }

    const found = validateIdentity(draft);
    setErrors(found);
    const first = (['name', 'proof', 'code'] as IdentityField[]).find(
      (field) => found[field]
    );
    if (first) {
      document.getElementById(`pr-v-${first}`)?.focus();
      return;
    }
    onConfirm(identityFromDraft(draft));
  };

  return (
    <Modal
      labelledBy="pr-v-t"
      describedBy="pr-v-d"
      dismissible
      onClose={onCancel}
      autoFocusSelector=".pr-opt2 input:checked"
    >
      <form noValidate onSubmit={handleSubmit}>
        <h2 id="pr-v-t">Confirm it’s you</h2>
        <p className="pr-sub" id="pr-v-d">
          So only you can see your report.
        </p>

        {connected ? null : (
          <p className="pr-notice pr-notice-info pr-v-soon" role="status">
            <Info className="pr-ico" aria-hidden="true" />
            <span>{IDENTITY_SOON_NOTICE}</span>
          </p>
        )}

        <div className="pr-stack">
          <div className="pr-opt2" role="radiogroup" aria-label="How did you report?">
            <label>
              <input
                type="radio"
                name="pr-v-mode"
                value="named"
                checked={draft.mode === 'named'}
                onChange={() => setMode('named')}
              />
              <span>
                <b>
                  <User className="pr-ico" aria-hidden="true" />
                  I shared my details
                </b>
                Name and contact detail
              </span>
            </label>
            <label>
              <input
                type="radio"
                name="pr-v-mode"
                value="anon"
                checked={draft.mode === 'anon'}
                onChange={() => setMode('anon')}
              />
              <span>
                <b>
                  <EyeOff className="pr-ico" aria-hidden="true" />
                  I stayed anonymous
                </b>
                Tracking code
              </span>
            </label>
          </div>

          {draft.mode === 'anon' ? (
            <div className="pr-field">
              <label htmlFor="pr-v-code">Tracking code</label>
              <div className="pr-inp">
                <Shield className="pr-ico" aria-hidden="true" />
                <input
                  className="pr-input"
                  id="pr-v-code"
                  name="code"
                  autoComplete="off"
                  autoCapitalize="characters"
                  maxLength={9}
                  placeholder="e.g. ABCD-2345"
                  value={draft.code}
                  onChange={(event) => setText('code', event.target.value)}
                  {...invalidProps({ errors, field: 'code' })}
                />
              </div>
              <FieldError errors={errors} field="code" />
            </div>
          ) : (
            <>
              <div className="pr-field">
                <label htmlFor="pr-v-name">Full name</label>
                <div className="pr-inp">
                  <User className="pr-ico" aria-hidden="true" />
                  <input
                    className="pr-input"
                    id="pr-v-name"
                    name="name"
                    autoComplete="name"
                    value={draft.name}
                    onChange={(event) => setText('name', event.target.value)}
                    {...invalidProps({ errors, field: 'name' })}
                  />
                </div>
                <FieldError errors={errors} field="name" />
              </div>

              <div className="pr-field">
                <label htmlFor="pr-v-proof">Phone number or email</label>
                <div className="pr-inp">
                  <Phone className="pr-ico" aria-hidden="true" />
                  <input
                    className="pr-input"
                    id="pr-v-proof"
                    name="proof"
                    type="text"
                    autoComplete="off"
                    placeholder="07XX XXX XXX or name@example.com"
                    value={draft.proof}
                    onChange={(event) => setText('proof', event.target.value)}
                    {...invalidProps({ errors, field: 'proof' })}
                  />
                </div>
                <FieldError errors={errors} field="proof" />
              </div>
            </>
          )}
        </div>

        <div className="pr-acts">
          <button
            type="button"
            className="pr-btn pr-btn-line"
            onClick={onCancel}
          >
            Cancel
          </button>
          {connected ? null : (
            <button type="button" className="pr-btn pr-btn-line" onClick={onSkip}>
              Skip and use my ticket number
            </button>
          )}
          <button type="submit" className="pr-btn pr-btn-navy">
            Continue
            <span className="pr-arrow">
              <ArrowRight className="pr-ico" aria-hidden="true" />
            </span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
