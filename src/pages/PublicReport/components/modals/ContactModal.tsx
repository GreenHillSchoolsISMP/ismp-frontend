import { useState, type FormEvent } from 'react';
import { ArrowRight, EyeOff, Mail, Phone, Shield, User } from 'lucide-react';
import { CONTACT_FIELDS, CONTACT_ROLES } from '../../constants';
import {
  validateContact,
  type ContactDraft,
  type ContactErrors,
  type ContactTextField,
} from '../../contact';
import { FieldError, invalidProps } from '../../../../components/ReportForm/parts/fieldState';
import { Modal } from './Modal';

interface ContactModalProps {
  contact: ContactDraft;
  errors: ContactErrors;
  /** True while the report is on its way, so nothing can be pressed twice. */
  sending: boolean;
  /** What the server said when the last attempt failed. */
  error?: string | null;
  /** Only the teams that accept anonymous reports offer the choice. */
  allowAnonymous: boolean;
  onTextChange: (field: ContactTextField, value: string) => void;
  onConsentChange: (consent: boolean) => void;
  onModeChange: (anonymous: boolean) => void;
  onErrors: (errors: ContactErrors) => void;
  onSend: (contact: ContactDraft) => void;
  /** Closes the pop-up and leaves the report exactly as it was. */
  onBack: () => void;
}

/**
 * Asks who is reporting, so the team can come back with questions. People
 * reporting to a team that accepts anonymous reports can skip it entirely; an
 * anonymous report leaves with no name, phone or email in it.
 */
export function ContactModal({
  contact,
  errors,
  sending,
  error,
  allowAnonymous,
  onTextChange,
  onConsentChange,
  onModeChange,
  onErrors,
  onSend,
  onBack,
}: ContactModalProps) {
  const [honeypot, setHoneypot] = useState('');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // A bot fills in the hidden field; a person never sees it.
    if (honeypot) return;

    const found = validateContact(contact);
    onErrors(found);
    const first = CONTACT_FIELDS.find((field) => found[field]);
    if (first) {
      document.getElementById(`pr-c-${first}`)?.focus();
      return;
    }
    onSend(contact);
  };

  return (
    <Modal
      labelledBy="pr-m-t"
      describedBy="pr-m-d"
      dismissible
      onClose={onBack}
      autoFocusSelector={
        allowAnonymous ? '.pr-opt2 input:checked' : '#pr-c-name'
      }
    >
      <form noValidate onSubmit={handleSubmit}>
        <h2 id="pr-m-t">
          {allowAnonymous ? 'How would you like to report?' : 'Your contact details'}
        </h2>
        <p className="pr-sub" id="pr-m-d">
          {contact.anonymous
            ? 'We won’t ask who you are.'
            : 'So the team can reach you if they need more information.'}
        </p>

        <div className="pr-stack">
          {allowAnonymous && (
            <div className="pr-opt2" role="radiogroup" aria-label="Report type">
              <label>
                <input
                  type="radio"
                  name="pr-c-mode"
                  value="named"
                  checked={!contact.anonymous}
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
                  name="pr-c-mode"
                  value="anon"
                  checked={contact.anonymous}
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
          )}

          {contact.anonymous ? (
            <div className="pr-notice pr-notice-info">
              <EyeOff className="pr-ico" aria-hidden="true" />
              <span>
                We won’t be able to contact you. Keep your tracking code to
                follow your report.
              </span>
            </div>
          ) : (
            <>
              <div className="pr-field">
                <label htmlFor="pr-c-name">Full name</label>
                <div className="pr-inp">
                  <User className="pr-ico" aria-hidden="true" />
                  <input
                    className="pr-input"
                    id="pr-c-name"
                    name="name"
                    autoComplete="name"
                    value={contact.name}
                    onChange={(event) =>
                      onTextChange('name', event.target.value)
                    }
                    {...invalidProps({ errors, field: 'name' })}
                  />
                </div>
                <FieldError errors={errors} field="name" />
              </div>

              <div className="pr-field">
                <label htmlFor="pr-c-phone">Phone number</label>
                <div className="pr-inp">
                  <Phone className="pr-ico" aria-hidden="true" />
                  <input
                    className="pr-input"
                    id="pr-c-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="07XX XXX XXX"
                    value={contact.phone}
                    onChange={(event) =>
                      onTextChange('phone', event.target.value)
                    }
                    {...invalidProps({ errors, field: 'phone' })}
                  />
                </div>
                <FieldError errors={errors} field="phone" />
              </div>

              <div className="pr-field">
                <label htmlFor="pr-c-email">
                  Email <span className="pr-hint">optional</span>
                </label>
                <div className="pr-inp">
                  <Mail className="pr-ico" aria-hidden="true" />
                  <input
                    className="pr-input"
                    id="pr-c-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={contact.email}
                    onChange={(event) =>
                      onTextChange('email', event.target.value)
                    }
                    {...invalidProps({ errors, field: 'email' })}
                  />
                </div>
                <FieldError errors={errors} field="email" />
              </div>

              <div className="pr-field">
                <label htmlFor="pr-c-role">I am a…</label>
                <select
                  className="pr-input"
                  id="pr-c-role"
                  name="role"
                  value={contact.role}
                  onChange={(event) =>
                    onTextChange('role', event.target.value)
                  }
                  {...invalidProps({ errors, field: 'role' })}
                >
                  <option value="">Choose one</option>
                  {CONTACT_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
                <FieldError errors={errors} field="role" />
              </div>

              <label className="pr-check">
                <input
                  type="checkbox"
                  id="pr-c-consent"
                  name="consent"
                  checked={contact.consent}
                  onChange={(event) => onConsentChange(event.target.checked)}
                  {...invalidProps({ errors, field: 'consent' })}
                />
                <span>
                  I agree that GreenHill Schools may use these details to contact
                  me about this report, in line with the Data Protection and
                  Privacy Act, 2019.
                </span>
              </label>
              <FieldError errors={errors} field="consent" />
            </>
          )}

          <div className="pr-hp" aria-hidden="true">
            <label>
              Leave this empty
              <input
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(event) => setHoneypot(event.target.value)}
              />
            </label>
          </div>

          <span className="pr-reassure">
            <Shield className="pr-ico" aria-hidden="true" />
            Only the team handling your report sees this.
          </span>
        </div>

        {error ? (
          <p className="pr-notice pr-notice-bad" role="alert">
            {error}
          </p>
        ) : null}

        <div className="pr-acts">
          <button type="button" className="pr-btn pr-btn-line" onClick={onBack}>
            Back
          </button>
          <button
            type="submit"
            className="pr-btn pr-btn-navy"
            disabled={sending}
          >
            {sending ? 'Sending…' : 'Send report'}
            <span className="pr-arrow">
              <ArrowRight className="pr-ico" aria-hidden="true" />
            </span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
