import { useState } from 'react';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  EMPTY_CONTACT,
  type ContactDraft,
  type ContactErrors,
  type ContactTextField,
} from '../../contact';
import { ContactModal } from './ContactModal';

interface HarnessProps {
  allowAnonymous?: boolean;
  sending?: boolean;
  error?: string | null;
  initial?: Partial<ContactDraft>;
  onSend: (contact: ContactDraft) => void;
  onBack: () => void;
}

function Harness({
  allowAnonymous = true,
  sending = false,
  error = null,
  initial,
  onSend,
  onBack,
}: HarnessProps) {
  const [contact, setContact] = useState<ContactDraft>({
    ...EMPTY_CONTACT,
    ...initial,
  });
  const [errors, setErrors] = useState<ContactErrors>({});

  const clearError = (field: ContactTextField | 'consent') =>
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });

  return (
    <ContactModal
      contact={contact}
      errors={errors}
      sending={sending}
      error={error}
      allowAnonymous={allowAnonymous}
      onTextChange={(field, value) => {
        setContact((current) => ({ ...current, [field]: value }));
        clearError(field);
      }}
      onConsentChange={(consent) => {
        setContact((current) => ({ ...current, consent }));
        clearError('consent');
      }}
      onModeChange={(anonymous) => {
        setContact((current) => ({ ...current, anonymous }));
        setErrors({});
      }}
      onErrors={setErrors}
      onSend={onSend}
      onBack={onBack}
    />
  );
}

function renderContact(props: Partial<HarnessProps> = {}) {
  const onSend = vi.fn();
  const onBack = vi.fn();
  const utils = render(
    <Harness onSend={onSend} onBack={onBack} {...props} />
  );
  return { ...utils, onSend, onBack };
}

const NAME = 'Mary Nakimuli';
const PHONE = '0772 123 456';

async function fillInDetails(
  user: ReturnType<typeof userEvent.setup>,
  values: { name?: string; phone?: string; email?: string } = {}
) {
  await user.type(
    document.getElementById('pr-c-name') as HTMLElement,
    values.name ?? NAME
  );
  await user.type(
    document.getElementById('pr-c-phone') as HTMLElement,
    values.phone ?? PHONE
  );
  if (values.email) {
    await user.type(
      document.getElementById('pr-c-email') as HTMLElement,
      values.email
    );
  }
  await user.selectOptions(
    document.getElementById('pr-c-role') as HTMLElement,
    'Parent/guardian'
  );
  await user.click(document.getElementById('pr-c-consent') as HTMLElement);
}

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
});

describe('ContactModal', () => {
  it('offers the choice only to the teams that take anonymous reports', () => {
    renderContact();

    expect(
      screen.getByRole('dialog', { name: 'How would you like to report?' })
    ).toBeInTheDocument();
    const group = screen.getByRole('radiogroup', { name: 'Report type' });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Share my details/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Stay anonymous/ })).not.toBeChecked();
    expect(screen.getByText('Full name')).toBeInTheDocument();
  });

  it('asks straight for the details when the team takes names only', () => {
    renderContact({ allowAnonymous: false });

    expect(
      screen.getByRole('dialog', { name: 'Your contact details' })
    ).toHaveAccessibleDescription(
      'So the team can reach you if they need more information.'
    );
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('puts the caret where the person has to start', () => {
    renderContact({ allowAnonymous: false });

    expect(document.getElementById('pr-c-name')).toHaveFocus();
  });

  it('puts the caret on the chosen report type', () => {
    renderContact();

    expect(screen.getByRole('radio', { name: /Share my details/ })).toHaveFocus();
  });

  it('names every detail that is still missing', async () => {
    const user = userEvent.setup();
    const { onSend } = renderContact({ allowAnonymous: false });

    await user.click(screen.getByRole('button', { name: /Send report/ }));

    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByText('Enter your first and last name.')).toBeInTheDocument();
    expect(
      screen.getByText('Enter a Ugandan phone number, e.g. 0772 123 456.')
    ).toBeInTheDocument();
    expect(screen.getByText('Choose one.')).toBeInTheDocument();
    expect(
      screen.getByText('Please agree so we can contact you.')
    ).toBeInTheDocument();
    expect(document.getElementById('pr-c-name')).toHaveFocus();
  });

  it('takes a typed email as something to check', async () => {
    const user = userEvent.setup();
    const { onSend } = renderContact({ allowAnonymous: false });

    await fillInDetails(user, { email: 'mary@' });
    await user.click(screen.getByRole('button', { name: /Send report/ }));

    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByText('Check the email address.')).toBeInTheDocument();
  });

  it('hands over the details once they are all in', async () => {
    const user = userEvent.setup();
    const { onSend } = renderContact({ allowAnonymous: false });

    await fillInDetails(user);
    await user.click(screen.getByRole('button', { name: /Send report/ }));

    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onSend.mock.calls[0][0]).toMatchObject({
      name: NAME,
      phone: PHONE,
      email: '',
      role: 'Parent/guardian',
      anonymous: false,
      consent: true,
    });
  });

  it('drops the details when the person stays anonymous', async () => {
    const user = userEvent.setup();
    const { onSend } = renderContact();

    await user.click(screen.getByRole('radio', { name: /Stay anonymous/ }));

    expect(screen.queryByLabelText('Full name')).toBeNull();
    expect(
      screen.getByText('We won’t ask who you are.')
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'We won’t be able to contact you. Keep your tracking code to follow your report.'
      )
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Send report/ }));

    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onSend.mock.calls[0][0]).toMatchObject({
      anonymous: true,
      name: '',
      phone: '',
      email: '',
      role: '',
      consent: false,
    });
  });

  it('stays quiet about sending from a filled honeypot', async () => {
    const user = userEvent.setup();
    const { onSend } = renderContact({ allowAnonymous: false });

    await fillInDetails(user);
    fireEvent.change(
      document.querySelector('input[name="website"]') as Element,
      { target: { value: 'http://spam.example' } }
    );
    await user.click(screen.getByRole('button', { name: /Send report/ }));

    expect(onSend).not.toHaveBeenCalled();
  });

  it('cannot be pressed twice while the report is on its way', () => {
    renderContact({ allowAnonymous: false, sending: true });

    const send = screen.getByRole('button', { name: /Sending/ });
    expect(send).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Send report/ })).toBeNull();
  });

  it('goes back to the report on Back', async () => {
    const user = userEvent.setup();
    const { onBack, onSend } = renderContact({ allowAnonymous: false });

    await user.click(screen.getByRole('button', { name: 'Back' }));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onSend).not.toHaveBeenCalled();
  });

  it('closes on Escape', async () => {
    const user = userEvent.setup();
    const { onBack } = renderContact({ allowAnonymous: false });

    await user.keyboard('{Escape}');

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('announces a send that failed without losing what was typed', () => {
    renderContact({
      allowAnonymous: false,
      error: 'Could not reach the server.',
      initial: { name: NAME, phone: PHONE },
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not reach the server.'
    );
    expect(document.getElementById('pr-c-name')).toHaveValue(NAME);
    expect(document.getElementById('pr-c-phone')).toHaveValue(PHONE);
  });

  it('sends again once the details are complete despite an earlier failure', async () => {
    const user = userEvent.setup();
    const { onSend } = renderContact({
      allowAnonymous: false,
      error: 'Could not reach the server.',
    });

    await fillInDetails(user);
    await user.click(screen.getByRole('button', { name: /Send report/ }));

    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it('says nothing about failure while the pop-up is fresh', () => {
    renderContact({ allowAnonymous: false });

    expect(screen.queryByRole('alert')).toBeNull();
  });
});
