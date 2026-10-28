import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import type { PublicReportReceipt } from '../../../../api/publicReport';
import { ReportSentModal } from './ReportSentModal';

const NAMED: PublicReportReceipt = {
  ticketNumber: 'INC-20261028-0016',
  trackingCode: null,
  departmentName: 'Security',
  anonymous: false,
};

const ANONYMOUS: PublicReportReceipt = {
  ...NAMED,
  anonymous: true,
};

const WITH_CODE: PublicReportReceipt = {
  ...NAMED,
  trackingCode: 'K7M2QP',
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
    expect(screen.getByText('INC-20261028-0016')).toBeInTheDocument();
  });

  it('copies the ticket number and says so', async () => {
    const writeText = stubClipboard(() => Promise.resolve());
    renderSent();

    fireEvent.click(
      screen.getByRole('button', { name: 'Copy ticket number INC-20261028-0016' })
    );

    expect(writeText).toHaveBeenCalledWith('INC-20261028-0016');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'INC-20261028-0016 copied.'
    );
  });

  it('asks people to write the number down when copying is blocked', async () => {
    stubClipboard(() => Promise.reject(new Error('blocked')));
    renderSent();

    fireEvent.click(
      screen.getByRole('button', { name: 'Copy ticket number INC-20261028-0016' })
    );

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Couldn’t copy. Please write down INC-20261028-0016.'
    );
  });

  it('tells an anonymous reporter the number is the only way back', () => {
    renderSent(ANONYMOUS);

    expect(
      screen.getByText(
        'Keep this ticket number safe. It’s the only way to track your report.'
      )
    ).toBeInTheDocument();
  });

  it('tells a named reporter what to track it with', () => {
    renderSent();

    expect(
      screen.getByText('Keep this ticket number to track your report.')
    ).toBeInTheDocument();
  });

  it('offers no tracking code when the backend minted none', () => {
    renderSent(ANONYMOUS);

    expect(screen.queryByText('Tracking code')).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Copy/ })).toHaveLength(1);
  });

  it('adds the tracking code the backend minted', () => {
    renderSent(WITH_CODE);

    expect(screen.getByText('Tracking code')).toBeInTheDocument();
    expect(screen.getByText('K7M2QP')).toBeInTheDocument();
    expect(screen.getByText('INC-20261028-0016')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Copy/ })).toHaveLength(2);
  });

  it('says the code is the only way back when there is one', () => {
    renderSent(WITH_CODE);

    expect(
      screen.getByText(
        'Keep this code safe. It’s the only way to track your report.'
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Keep this ticket number to track your report.')
    ).toBeNull();
  });

  it('copies the tracking code on its own button', async () => {
    const writeText = stubClipboard(() => Promise.resolve());
    renderSent(WITH_CODE);

    fireEvent.click(
      screen.getByRole('button', { name: 'Copy tracking code K7M2QP' })
    );

    expect(writeText).toHaveBeenCalledWith('K7M2QP');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'K7M2QP copied.'
    );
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

  it('puts the caret on the copy button', () => {
    renderSent(ANONYMOUS);

    expect(
      screen.getByRole('button', { name: 'Copy ticket number INC-20261028-0016' })
    ).toHaveFocus();
  });
});
