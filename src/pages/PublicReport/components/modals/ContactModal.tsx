import { useState, type FormEvent } from 'react';
import { ArrowRight, Mail, Phone, Shield, User, UserCog } from 'lucide-react';
import { CONTACT_FIELDS, CONTACT_ROLES } from '../../constants';
import {
  OTHER_ROLE,
  ROLE_MAX_LENGTH,
  validateContact,
  type ContactDraft,
  type ContactErrors,
  type ContactTextField,
} from '../../contact';
import { FieldError, invalidProps } from '../../../../components/ReportForm/parts/fieldState';
import { StaffLogo } from '../../../../components/StaffLogo';
import { Modal } from './Modal';

interface ContactModalProps {
  contact: ContactDraft;
  errors: ContactErrors;
  onTextChange: (field: ContactTextField, value: string) => void;
  onConsentChange: (consent: boolean) => void;
  onErrors: (errors: ContactErrors) => void;
  /** Checks the details and walks on to the review. */
  onReview: (contact: ContactDraft) => void;
  /** Closes the pop-up and goes back to the choice, keeping what was typed. */
  onBack: () => void;
}

/**
 * Asks who is reporting, so the team can come back with questions. It only
 * opens for people who chose "Share my details"; "Stay anonymous" takes them
 * straight to the review instead.
 */
export function ContactModal({
  contact,
  errors,
  onTextChange,
  onConsentChange,
  onErrors,
  onReview,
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
    onReview(contact);
  };

  return (
    <Modal
      labelledBy="pr-m-t"
      describedBy="pr-m-d"
      className="pr-modal-contact"
      dismissible
      onClose={onBack}
      autoFocusSelector="#pr-c-name"
    >
      <form noValidate onSubmit={handleSubmit} className="pr-contact-form">
        <div className="pr-contact-band">
          <span className="pr-contact-orb" aria-hidden="true" />
          <StaffLogo alt="" className="pr-contact-logo" />
          <div>
            <p className="pr-contact-brand">GreenHill Schools</p>
            <p className="pr-contact-brand-sub">Public report</p>
          </div>
        </div>

        <div className="pr-contact-body">
          <h2 id="pr-m-t">Your contact details</h2>
          <p className="pr-sub" id="pr-m-d">
            So the team can reach you if they need more information.
          </p>

          <div className="pr-stack">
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
                  onChange={(event) => onTextChange('name', event.target.value)}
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
                  onChange={(event) => onTextChange('phone', event.target.value)}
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
                  onChange={(event) => onTextChange('email', event.target.value)}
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
                onChange={(event) => onTextChange('role', event.target.value)}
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

            {contact.role === OTHER_ROLE ? (
              <div className="pr-field">
                <label htmlFor="pr-c-roleOther">Please tell us who you are</label>
                <div className="pr-inp">
                  <UserCog className="pr-ico" aria-hidden="true" />
                  <input
                    className="pr-input"
                    id="pr-c-roleOther"
                    name="roleOther"
                    maxLength={ROLE_MAX_LENGTH}
                    placeholder="e.g. Former student, Supplier"
                    value={contact.roleOther}
                    onChange={(event) =>
                      onTextChange('roleOther', event.target.value)
                    }
                    {...invalidProps({ errors, field: 'roleOther' })}
                  />
                </div>
                <FieldError errors={errors} field="roleOther" />
              </div>
            ) : null}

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
                I agree that GreenHill Schools may use these details to contact me
                about this report, in line with the Data Protection and Privacy
                Act, 2019.
              </span>
            </label>
            <FieldError errors={errors} field="consent" />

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
        </div>

        <div className="pr-acts pr-contact-acts">
          <button type="button" className="pr-btn pr-btn-line" onClick={onBack}>
            Back
          </button>
          <button type="submit" className="pr-btn pr-btn-navy">
            Review
            <span className="pr-arrow">
              <ArrowRight className="pr-ico" aria-hidden="true" />
            </span>
          </button>
        </div>
      </form>
    </Modal>
  );
}