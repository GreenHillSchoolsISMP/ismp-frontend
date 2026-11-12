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
  initial?: Partial<ContactDraft>;
  onReview: (contact: ContactDraft) => void;
  onBack: () => void;
}

function Harness({ initial, onReview, onBack }: HarnessProps) {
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
      onTextChange={(field, value) => {
        setContact((current) => ({ ...current, [field]: value }));
        clearError(field);
      }}
      onConsentChange={(consent) => {
        setContact((current) => ({ ...current, consent }));
        clearError('consent');
      }}
      onErrors={setErrors}
      onReview={onReview}
      onBack={onBack}
    />
  );
}

function renderContact(props: Partial<HarnessProps> = {}) {
  const onReview = vi.fn();
  const onBack = vi.fn();
  const utils = render(
    <Harness onReview={onReview} onBack={onBack} {...props} />
  );
  return { ...utils, onReview, onBack };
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
  it('asks for the details without offering the choice again', () => {
    renderContact();

    expect(
      screen.getByRole('dialog', { name: 'Your contact details' })
    ).toHaveAccessibleDescription(
      'So the team can reach you if they need more information.'
    );
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getByText('Full name')).toBeInTheDocument();
    expect(screen.getByLabelText('Phone number')).toBeInTheDocument();
    expect(screen.getByText('I am a…')).toBeInTheDocument();
  });

  it('puts the caret where the person has to start', () => {
    renderContact();

    expect(document.getElementById('pr-c-name')).toHaveFocus();
  });

  it('names every detail that is still missing', async () => {
    const user = userEvent.setup();
    const { onReview } = renderContact();

    await user.click(screen.getByRole('button', { name: 'Review' }));

    expect(onReview).not.toHaveBeenCalled();
    expect(
      screen.getByText('Enter your first and last name.')
    ).toBeInTheDocument();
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
    const { onReview } = renderContact();

    await fillInDetails(user, { email: 'mary@' });
    await user.click(screen.getByRole('button', { name: 'Review' }));

    expect(onReview).not.toHaveBeenCalled();
    expect(screen.getByText('Check the email address.')).toBeInTheDocument();
  });

  it('opens a box to write in who they are once Other is chosen', async () => {
    const user = userEvent.setup();
    renderContact();

    expect(screen.queryByLabelText('Please tell us who you are')).toBeNull();

    await user.selectOptions(screen.getByLabelText('I am a…'), 'Other');

    expect(screen.getByLabelText('Please tell us who you are')).toBeInTheDocument();
  });

  it('will not go on while Other is chosen and nothing is written in', async () => {
    const user = userEvent.setup();
    const { onReview } = renderContact();
    await fillInDetails(user);
    await user.selectOptions(screen.getByLabelText('I am a…'), 'Other');

    await user.click(screen.getByRole('button', { name: 'Review' }));

    expect(screen.getByText('Please tell us who you are.')).toBeInTheDocument();
    expect(screen.getByLabelText('Please tell us who you are')).toHaveFocus();
    expect(onReview).not.toHaveBeenCalled();
  });

  it('hands over the details once they are all in', async () => {
    const user = userEvent.setup();
    const { onReview } = renderContact();

    await fillInDetails(user);
    await user.click(screen.getByRole('button', { name: 'Review' }));

    expect(onReview).toHaveBeenCalledTimes(1);
    expect(onReview.mock.calls[0][0]).toMatchObject({
      name: NAME,
      phone: PHONE,
      email: '',
      role: 'Parent/guardian',
      anonymous: false,
      consent: true,
    });
  });

  it('stays quiet about a filled honeypot and keeps the details', async () => {
    const user = userEvent.setup();
    const { onReview } = renderContact();

    await fillInDetails(user);
    fireEvent.change(
      document.querySelector('input[name="website"]') as Element,
      { target: { value: 'http://spam.example' } }
    );
    await user.click(screen.getByRole('button', { name: 'Review' }));

    expect(onReview).not.toHaveBeenCalled();
    expect(document.getElementById('pr-c-name')).toHaveValue(NAME);
  });

  it('goes back to the choice on Back', async () => {
    const user = userEvent.setup();
    const { onBack, onReview } = renderContact();

    await user.click(screen.getByRole('button', { name: 'Back' }));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onReview).not.toHaveBeenCalled();
  });

  it('closes on Escape', async () => {
    const user = userEvent.setup();
    const { onBack } = renderContact();

    await user.keyboard('{Escape}');

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('keeps what was typed while the details are checked again', async () => {
    const user = userEvent.setup();
    const { onReview } = renderContact();

    await user.type(
      document.getElementById('pr-c-name') as HTMLElement,
      'Mary'
    );
    await user.click(screen.getByRole('button', { name: 'Review' }));

    expect(screen.getByText('Enter your first and last name.')).toBeInTheDocument();
    expect(document.getElementById('pr-c-name')).toHaveValue('Mary');
    expect(onReview).not.toHaveBeenCalled();
  });
});