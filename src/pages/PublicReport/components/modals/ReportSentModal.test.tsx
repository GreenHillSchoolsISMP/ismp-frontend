import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import type { PublicReportReceipt } from '../../../../api/publicReport';
import { ReportSentModal } from './ReportSentModal';

const NAMED: PublicReportReceipt = {
  ticketNumber: 'INC-2026-0317',
  trackingCode: null,
  departmentName: 'Security',
  anonymous: false,
};

const ANONYMOUS: PublicReportReceipt = {
  ...NAMED,
  trackingCode: 'K7M2QP',
  anonymous: true,
};

function stubClipboard(writeText: (value: string) => Promise<void>) {
  const spy = vi.fn(writeText);
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: spy },
    configurable: true,
  });
  return spy;
}

function renderSent(
  receipt: PublicReportReceipt = NAMED,
  props: { departmentName?: string; onTrack?: () => void } = {}
) {
  const onDone = vi.fn();
  const utils = render(
    <ReportSentModal
      receipt={receipt}
      departmentName={props.departmentName ?? 'Discipline'}
      onDone={onDone}
      onTrack={props.onTrack}
    />
  );
  return { ...utils, onDone };
}

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
});

describe('ReportSentModal', () => {
  it('confirms the report reached the team that owns it', () => {
    renderSent();

    expect(
      screen.getByRole('dialog', { name: 'Report sent' })
    ).toHaveAccessibleDescription(
      'Thank you. The Security team has your report.'
    );
  });

  it('falls back to the team the form was filled in for', () => {
    renderSent(
      { ...NAMED, departmentName: null },
      { departmentName: 'Discipline' }
    );

    expect(
      screen.getByText('Thank you. The Discipline team has your report.')
    ).toBeInTheDocument();
  });

  it('shows the ticket number in full', () => {
    renderSent();

    expect(screen.getByText('Ticket number')).toBeInTheDocument();
    expect(screen.getByText('INC-2026-0317')).toBeInTheDocument();
  });

  it('copies the ticket number and says so', async () => {
    const writeText = stubClipboard(() => Promise.resolve());
    renderSent();

    fireEvent.click(
      screen.getByRole('button', { name: 'Copy ticket number INC-2026-0317' })
    );

    expect(writeText).toHaveBeenCalledWith('INC-2026-0317');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'INC-2026-0317 copied.'
    );
  });

  it('asks people to write the number down when copying is blocked', async () => {
    stubClipboard(() => Promise.reject(new Error('blocked')));
    renderSent();

    fireEvent.click(
      screen.getByRole('button', { name: 'Copy ticket number INC-2026-0317' })
    );

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Couldn’t copy. Please write down INC-2026-0317.'
    );
  });

  it('gives an anonymous reporter a tracking code to keep', () => {
    renderSent(ANONYMOUS);

    expect(screen.getByText('Tracking code')).toBeInTheDocument();
    expect(screen.getByText('K7M2QP')).toBeInTheDocument();
    expect(
      screen.getByText(/Keep this code safe. It’s the only way to track/)
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Copy/ })).toHaveLength(2);
  });

  it('copies the tracking code on its own button', async () => {
    const writeText = stubClipboard(() => Promise.resolve());
    renderSent(ANONYMOUS);

    fireEvent.click(
      screen.getByRole('button', { name: 'Copy tracking code K7M2QP' })
    );

    expect(writeText).toHaveBeenCalledWith('K7M2QP');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'K7M2QP copied.'
    );
  });

  it('tells a named reporter what to track it with', () => {
    renderSent();

    expect(screen.queryByText('Tracking code')).toBeNull();
    expect(
      screen.getByText(
        'To track your report, use this ticket number with the name and phone number you entered.'
      )
    ).toBeInTheDocument();
  });

  it('shows a tracking code only for an anonymous report', () => {
    renderSent({ ...ANONYMOUS, anonymous: false });

    expect(screen.queryByText('Tracking code')).toBeNull();
  });

  it('finishes on Done', () => {
    const { onDone } = renderSent();

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('offers tracking only once there is somewhere to go', () => {
    const { unmount } = renderSent();
    expect(screen.queryByRole('button', { name: /Track this report/ })).toBeNull();
    unmount();

    const onTrack = vi.fn();
    renderSent(NAMED, { onTrack });
    fireEvent.click(screen.getByRole('button', { name: /Track this report/ }));

    expect(onTrack).toHaveBeenCalledTimes(1);
  });

  it('puts the caret on the first copy button', () => {
    renderSent(ANONYMOUS);

    expect(
      screen.getByRole('button', { name: 'Copy ticket number INC-2026-0317' })
    ).toHaveFocus();
  });
});
