import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmIdentityModal, IDENTITY_SOON_NOTICE } from './ConfirmIdentityModal';

function renderModal({ connected = true }: { connected?: boolean } = {}) {
  const onConfirm = vi.fn();
  const onSkip = vi.fn();
  const onCancel = vi.fn();
  render(
    <ConfirmIdentityModal
      connected={connected}
      onConfirm={onConfirm}
      onSkip={onSkip}
      onCancel={onCancel}
    />
  );
  return { onConfirm, onSkip, onCancel };
}

afterEach(cleanup);

describe('ConfirmIdentityModal', () => {
  it('says who it is for and why it is asked', () => {
    renderModal();

    expect(
      screen.getByRole('dialog', { name: 'Confirm it’s you' })
    ).toBeInTheDocument();
    expect(screen.getByText('So only you can see your report.')).toBeInTheDocument();
  });

  it('starts with a name and a phone-or-email field', () => {
    renderModal();

    expect(screen.getByRole('radio', { name: /I shared my details/ })).toBeChecked();
    expect(screen.getByLabelText('Full name')).toBeInTheDocument();
    expect(screen.getByLabelText('Phone number or email')).toBeInTheDocument();
    expect(screen.queryByLabelText('Tracking code')).toBeNull();
  });

  it('asks for the tracking code of an anonymous report instead', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.click(screen.getByRole('radio', { name: /I stayed anonymous/ }));

    expect(screen.getByLabelText('Tracking code')).toBeInTheDocument();
    expect(screen.queryByLabelText('Full name')).toBeNull();
    expect(screen.queryByLabelText('Phone number or email')).toBeNull();
  });

  it('points at the name before the contact detail', async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderModal();

    await user.click(screen.getByRole('button', { name: /Continue/ }));

    expect(screen.getByText('Enter the name you used when reporting.')).toBeInTheDocument();
    expect(document.getElementById('pr-v-name')).toHaveFocus();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('refuses a contact detail that is neither phone nor email', async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderModal();

    await user.type(screen.getByLabelText('Full name'), 'Mary Nakimuli');
    await user.type(screen.getByLabelText('Phone number or email'), '123');
    await user.click(screen.getByRole('button', { name: /Continue/ }));

    expect(
      screen.getByText('Enter the phone number or email you gave when reporting.')
    ).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('refuses a tracking code that is not eight characters', async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderModal();

    await user.click(screen.getByRole('radio', { name: /I stayed anonymous/ }));
    await user.type(screen.getByLabelText('Tracking code'), 'K7M2');
    await user.click(screen.getByRole('button', { name: /Continue/ }));

    expect(
      screen.getByText('Enter your tracking code, e.g. ABCD-2345.')
    ).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('forgets a complaint as soon as the answer changes', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.click(screen.getByRole('button', { name: /Continue/ }));
    expect(screen.getByText('Enter the name you used when reporting.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Full name'), 'Mary Nakimuli');

    expect(
      screen.queryByText('Enter the name you used when reporting.')
    ).toBeNull();
  });

  it('confirms a phone proof', async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderModal();

    await user.type(screen.getByLabelText('Full name'), 'Mary Nakimuli');
    await user.type(screen.getByLabelText('Phone number or email'), '0772 123 456');
    await user.click(screen.getByRole('button', { name: /Continue/ }));

    expect(onConfirm).toHaveBeenCalledWith({
      mode: 'named',
      name: 'Mary Nakimuli',
      proof: '+256772123456',
    });
  });

  it('confirms an email proof', async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderModal();

    await user.type(screen.getByLabelText('Full name'), 'Mary Nakimuli');
    await user.type(screen.getByLabelText('Phone number or email'), 'mary@example.com');
    await user.click(screen.getByRole('button', { name: /Continue/ }));

    expect(onConfirm).toHaveBeenCalledWith({
      mode: 'named',
      name: 'Mary Nakimuli',
      proof: 'mary@example.com',
    });
  });

  it('confirms a tracking code the way the backend writes it', async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderModal();

    await user.click(screen.getByRole('radio', { name: /I stayed anonymous/ }));
    await user.type(screen.getByLabelText('Tracking code'), 'k7m2-9qxa');
    await user.click(screen.getByRole('button', { name: /Continue/ }));

    expect(onConfirm).toHaveBeenCalledWith({ mode: 'anon', code: 'K7M2-9QXA' });
  });

  it('leaves without confirming when cancelled', async () => {
    const user = userEvent.setup();
    const { onCancel, onConfirm } = renderModal();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('leaves without confirming on Escape', async () => {
    const user = userEvent.setup();
    const { onCancel } = renderModal();

    await user.keyboard('{Escape}');

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('says the check is coming soon while the backend cannot do it', () => {
    renderModal({ connected: false });

    expect(screen.getByText(IDENTITY_SOON_NOTICE)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Skip and use my ticket number' })
    ).toBeInTheDocument();
  });

  it('says nothing about coming soon once the backend can check', () => {
    renderModal({ connected: true });

    expect(screen.queryByText(IDENTITY_SOON_NOTICE)).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Skip and use my ticket number' })
    ).toBeNull();
  });

  it('continues to the ticket number without sending anything', async () => {
    const user = userEvent.setup();
    const { onConfirm, onSkip } = renderModal({ connected: false });

    await user.type(screen.getByLabelText('Full name'), 'Mary Nakimuli');
    await user.type(screen.getByLabelText('Phone number or email'), '0772 123 456');
    await user.click(screen.getByRole('button', { name: /Continue/ }));

    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('lets Continue go on even when nothing was filled in', async () => {
    const user = userEvent.setup();
    const { onSkip, onConfirm } = renderModal({ connected: false });

    await user.click(screen.getByRole('button', { name: /Continue/ }));

    expect(
      screen.queryByText('Enter the name you used when reporting.')
    ).toBeNull();
    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('skips to the ticket number straight away', async () => {
    const user = userEvent.setup();
    const { onSkip, onConfirm } = renderModal({ connected: false });

    await user.click(
      screen.getByRole('button', { name: 'Skip and use my ticket number' })
    );

    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
