import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { FormCompleteModal } from './FormCompleteModal';

function renderComplete() {
  const onReview = vi.fn();
  const onSubmit = vi.fn();
  const utils = render(
    <FormCompleteModal onReview={onReview} onSubmit={onSubmit} />
  );
  return { ...utils, onReview, onSubmit };
}

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
});

describe('FormCompleteModal', () => {
  it('says the form is filled in', () => {
    renderComplete();
    const dialog = screen.getByRole('dialog', {
      name: 'Form completed successfully',
    });

    expect(dialog).toHaveClass('pr-modal-small');
    expect(dialog).toHaveAccessibleDescription(
      'All the required details are filled in. You can submit your report now.'
    );
    expect(dialog.querySelector('.pr-done-ico-green')).not.toBeNull();
  });

  it('puts the caret on Submit', () => {
    renderComplete();

    expect(screen.getByRole('button', { name: 'Submit' })).toHaveFocus();
  });

  it('goes back to the answers on Review', async () => {
    const user = userEvent.setup();
    const { onReview, onSubmit } = renderComplete();

    await user.click(screen.getByRole('button', { name: 'Review' }));

    expect(onReview).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('carries on to the contact details on Submit', async () => {
    const user = userEvent.setup();
    const { onReview, onSubmit } = renderComplete();

    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onReview).not.toHaveBeenCalled();
  });

  it('treats Escape as a wish to look over the answers', async () => {
    const user = userEvent.setup();
    const { onReview } = renderComplete();

    await user.keyboard('{Escape}');

    expect(onReview).toHaveBeenCalledTimes(1);
  });
});
