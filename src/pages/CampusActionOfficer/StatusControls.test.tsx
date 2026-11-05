import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RecentTicketStatus } from '../../types';
import { StatusControls } from './StatusControls';

afterEach(cleanup);

type OnUpdate = (status: RecentTicketStatus, message: string) => Promise<string | null>;

const renderControls = (
  onUpdate: OnUpdate,
  overrides: Partial<Parameters<typeof StatusControls>[0]> = {}
) =>
  render(
    <StatusControls
      ticketId="INC-1"
      status="In Progress"
      assigneeName="Daniel O."
      heldByMe
      canAccept
      canUpdateStatus
      onAssignToMe={() => {}}
      onAccept={() => {}}
      onUpdate={onUpdate}
      {...overrides}
    />
  );

const startResolving = (text?: string) => {
  fireEvent.click(screen.getByTestId('status-INC-1-resolved'));
  if (text !== undefined) {
    fireEvent.change(screen.getByTestId('status-message-INC-1'), { target: { value: text } });
  }
};

describe('StatusControls resolution form', () => {
  it('shows a required text field and submit button once Resolved is chosen', () => {
    renderControls(vi.fn());
    expect(screen.queryByTestId('status-message-INC-1')).not.toBeInTheDocument();

    startResolving();

    expect(screen.getByLabelText('How was this resolved? (required)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Submit resolution/ })).toBeInTheDocument();
    expect(screen.getByText(/requester will see this and be asked to confirm/i)).toBeInTheDocument();
  });

  it('refuses a short explanation without calling the backend', () => {
    const onUpdate = vi.fn();
    renderControls(onUpdate);

    startResolving('too short');
    fireEvent.click(screen.getByTestId('status-submit-INC-1'));

    expect(screen.getByRole('alert')).toHaveTextContent(/at least 10 characters/i);
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('trims the explanation before submitting it', async () => {
    const onUpdate = vi.fn().mockResolvedValue(null);
    renderControls(onUpdate);

    startResolving('   Replaced the faulty cable.   ');
    fireEvent.click(screen.getByTestId('status-submit-INC-1'));

    await waitFor(() =>
      expect(onUpdate).toHaveBeenCalledWith('Resolved', 'Replaced the faulty cable.')
    );
  });

  it('shows the backend error, keeps the text, and lets the officer try again', async () => {
    const onUpdate = vi
      .fn()
      .mockResolvedValueOnce('Explain what was done in more detail.')
      .mockResolvedValueOnce(null);
    renderControls(onUpdate);

    startResolving('Replaced the faulty cable.');
    fireEvent.click(screen.getByTestId('status-submit-INC-1'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Explain what was done in more detail.'
    );
    expect(screen.getByTestId('status-message-INC-1')).toHaveValue('Replaced the faulty cable.');
    expect(screen.getByTestId('status-message-INC-1')).toHaveAttribute('aria-invalid', 'true');

    fireEvent.click(screen.getByTestId('status-submit-INC-1'));

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(onUpdate).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId('status-message-INC-1')).not.toBeInTheDocument();
  });

  it('disables the button while saving so the resolution is sent once', async () => {
    let finish: (value: string | null) => void = () => {};
    const onUpdate = vi.fn(
      () => new Promise<string | null>((resolve) => { finish = resolve; })
    );
    renderControls(onUpdate);

    startResolving('Replaced the faulty cable.');
    const submit = screen.getByTestId('status-submit-INC-1');
    fireEvent.click(submit);

    expect(submit).toBeDisabled();
    expect(submit).toHaveTextContent('Saving...');
    fireEvent.click(submit);
    expect(onUpdate).toHaveBeenCalledTimes(1);

    finish(null);
    await waitFor(() => expect(screen.queryByTestId('status-submit-INC-1')).not.toBeInTheDocument());
  });

  it('does not ask for a resolution when moving to another status', async () => {
    const onUpdate = vi.fn().mockResolvedValue(null);
    renderControls(onUpdate);

    fireEvent.click(screen.getByTestId('status-INC-1-pending'));
    expect(screen.getByLabelText('Note for the requester (optional)')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('status-submit-INC-1'));

    await waitFor(() => expect(onUpdate).toHaveBeenCalledWith('Pending', ''));
  });

  it('offers no resolution form to someone without permission', () => {
    renderControls(vi.fn(), { canUpdateStatus: false });

    expect(screen.queryByTestId('status-INC-1-resolved')).not.toBeInTheDocument();
    expect(screen.getByText('You do not have permission to change the status.')).toBeInTheDocument();
  });

  it('offers no resolution form on a ticket held by someone else', () => {
    renderControls(vi.fn(), { heldByMe: false });

    expect(screen.queryByTestId('status-INC-1-resolved')).not.toBeInTheDocument();
    expect(screen.getByText('Daniel O. is working on this ticket.')).toBeInTheDocument();
  });
});
