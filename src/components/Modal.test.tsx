import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Modal } from './Modal';

/** Passes a brand new onClose on every render, as many dialogs do. */
function Typing() {
  const [text, setText] = useState('');
  return (
    <Modal open onClose={() => setText('')} title="Write a note">
      <textarea aria-label="Note" value={text} onChange={(event) => setText(event.currentTarget.value)} />
    </Modal>
  );
}

describe('Modal', () => {
  it('keeps the cursor in a field while the person types', async () => {
    const user = userEvent.setup();
    render(<Typing />);

    const note = screen.getByLabelText('Note');
    await user.click(note);
    await user.keyboard('abc');

    expect(note).toHaveValue('abc');
    expect(note).toHaveFocus();
  });
});
