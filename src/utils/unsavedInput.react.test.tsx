import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hasUnsavedInput, trackUnsavedInput } from './unsavedInput';

/**
 * The forms in this app are controlled: React holds the text in state and writes
 * it back into the field on every keystroke. That is the case this file guards,
 * because it is where comparing a field with its starting value stops working.
 */
function ControlledForm() {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [agreed, setAgreed] = useState(false);

  return (
    <form>
      <label>
        Name
        <input value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label>
        Note
        <textarea value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      <label>
        Agree
        <input
          type="checkbox"
          checked={agreed}
          onChange={(event) => setAgreed(event.target.checked)}
        />
      </label>
    </form>
  );
}

let stopTracking: () => void = () => undefined;

beforeEach(() => {
  stopTracking = trackUnsavedInput();
});

afterEach(() => {
  stopTracking();
  stopTracking = () => undefined;
  cleanup();
});

describe('hasUnsavedInput with controlled React fields', () => {
  it('is quiet before anything has been typed', () => {
    render(<ControlledForm />);

    expect(hasUnsavedInput()).toBe(false);
  });

  it('reports a controlled input the user typed into', async () => {
    const user = userEvent.setup();
    render(<ControlledForm />);

    await user.type(screen.getByLabelText('Name'), 'Ada');

    expect(hasUnsavedInput()).toBe(true);
  });

  it('reports a controlled textarea the user typed into', async () => {
    const user = userEvent.setup();
    render(<ControlledForm />);

    await user.type(screen.getByLabelText('Note'), 'Half a description');

    expect(hasUnsavedInput()).toBe(true);
  });

  it('reports a box the user ticked', async () => {
    const user = userEvent.setup();
    render(<ControlledForm />);

    await user.click(screen.getByLabelText('Agree'));

    expect(hasUnsavedInput()).toBe(true);
  });

  it('goes quiet again once the form is handed in', async () => {
    const user = userEvent.setup();
    render(<ControlledForm />);
    await user.type(screen.getByLabelText('Name'), 'Ada');

    fireEvent.submit(document.querySelector('form') as HTMLFormElement);

    expect(hasUnsavedInput()).toBe(false);
  });
});