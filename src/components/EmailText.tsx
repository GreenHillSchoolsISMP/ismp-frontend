import React from 'react';
import './EmailText.css';

interface EmailTextProps {
  /** The address to show, e.g. `demo.admin@greenhillacademy.ac.ug`. */
  email: string;
  className?: string;
}

/**
 * An email address that never breaks inside a word: it may only wrap before
 * the "@". A half that is still too wide for the space gets an ellipsis, while
 * the full address stays in the tooltip and the text stays selectable.
 */
export const EmailText: React.FC<EmailTextProps> = ({ email, className }) => {
  const at = email.lastIndexOf('@');
  const local = at > 0 ? email.slice(0, at) : email;
  const domain = at > 0 ? email.slice(at) : '';

  return (
    <span
      className={className ? `email-text ${className}` : 'email-text'}
      title={email}
    >
      <span className="email-text__part">{local}</span>
      {domain ? <wbr /> : null}
      {domain ? <span className="email-text__part">{domain}</span> : null}
    </span>
  );
};
