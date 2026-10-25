import { render, screen, cleanup, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { Modal } from './Modal';

function renderModal(props: {
  dismissible?: boolean;
  onClose?: () => void;
  small?: boolean;
  autoFocusSelector?: string;
}) {
  const onClose = props.onClose ?? vi.fn();
  const utils = render(
    <Modal
      labelledBy="pr-m-t"
      describedBy="pr-m-d"
      small={props.small}
      dismissible={props.dismissible}
      onClose={onClose}
      autoFocusSelector={props.autoFocusSelector}
    >
      <h2 id="pr-m-t">Part 1 complete</h2>
      <p id="pr-m-d">Body copy.</p>
      <button type="button">First</button>
      <button type="button">Last</button>
    </Modal>
  );
  return { ...utils, onClose };
}

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
});

describe('Modal', () => {
  it('renders a labelled dialog over the whole page', () => {
    const { container } = renderModal({});
    const dialog = screen.getByRole('dialog', { name: 'Part 1 complete' });

    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-describedby', 'pr-m-d');
    expect(dialog).toHaveAttribute('tabindex', '-1');
    expect(container.contains(dialog)).toBe(false);
    expect(document.body.contains(dialog)).toBe(true);
    expect(dialog.parentElement).toHaveClass('pr-modal-wrap');
  });

  it('adds the narrower box only when asked', () => {
    renderModal({ small: true });

    expect(screen.getByRole('dialog')).toHaveClass('pr-modal-small');
  });

  it('moves focus into the dialog when it opens', () => {
    renderModal({});

    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  it('puts the caret on the control it was pointed at', () => {
    renderModal({ autoFocusSelector: 'button:last-of-type' });

    expect(screen.getByRole('button', { name: 'Last' })).toHaveFocus();
  });

  it('falls back to the dialog when that control is not there', () => {
    renderModal({ autoFocusSelector: '.pr-not-here' });

    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  it('returns focus to whatever opened it', () => {
    const opener = document.createElement('button');
    opener.textContent = 'Open';
    document.body.append(opener);
    opener.focus();

    const { unmount } = renderModal({});
    expect(screen.getByRole('dialog')).toHaveFocus();

    unmount();

    expect(opener).toHaveFocus();
    opener.remove();
  });

  it('keeps the page from scrolling behind it', () => {
    const { unmount } = renderModal({});

    expect(document.body.style.overflow).toBe('hidden');

    unmount();

    expect(document.body.style.overflow).toBe('');
  });

  it('ignores Escape when it cannot be dismissed', async () => {
    const user = userEvent.setup();
    const { onClose } = renderModal({});

    await user.keyboard('{Escape}');

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('ignores a click outside when it cannot be dismissed', async () => {
    const user = userEvent.setup();
    const { onClose } = renderModal({});

    await user.click(document.querySelector('.pr-modal-wrap') as HTMLElement);

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('closes with Escape when it can be dismissed', async () => {
    const user = userEvent.setup();
    const { onClose } = renderModal({ dismissible: true });

    await user.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on a click outside when it can be dismissed', async () => {
    const user = userEvent.setup();
    const { onClose } = renderModal({ dismissible: true });

    await user.click(document.querySelector('.pr-modal-wrap') as HTMLElement);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stays open on a click inside when it can be dismissed', async () => {
    const user = userEvent.setup();
    const { onClose } = renderModal({ dismissible: true });
    const dialog = screen.getByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: 'First' }));

    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps Tab inside the dialog', async () => {
    const user = userEvent.setup();
    renderModal({});
    const dialog = screen.getByRole('dialog');
    const first = within(dialog).getByRole('button', { name: 'First' });
    const last = within(dialog).getByRole('button', { name: 'Last' });

    last.focus();
    await user.tab();
    expect(first).toHaveFocus();

    await user.tab({ shift: true });
    expect(last).toHaveFocus();
  });
});
