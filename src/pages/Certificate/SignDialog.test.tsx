import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { apiClient } from '../../api/client';
import { UserContext, type UserContextValue } from '../../context/UserContext';
import { staffCertificate } from '../../test/certificateFixture';
import { MAX_SIGNATURE_BYTES, SignDialog } from './SignDialog';

function rejectWith(status: number, detail: string) {
  return Object.assign(new Error(detail), {
    isAxiosError: true,
    response: { status, data: { detail } },
  });
}

/** jsdom has no canvas; this stand-in records what the pad would draw. */
function stubCanvas() {
  const context = {
    setTransform: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    stroke: vi.fn(),
    clearRect: vi.fn(),
    lineWidth: 0,
    lineCap: '',
    lineJoin: '',
    strokeStyle: '',
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
    `data:image/png;base64,${'A'.repeat(64)}`
  );
}

let post: MockInstance;

function renderDialog(as: 'officer' | 'supervisor' = 'officer') {
  const onSigned = vi.fn();
  const onClose = vi.fn();
  render(
    <UserContext.Provider
      value={
        {
          profile: {
            fullName: 'Peter Wanyama',
            username: 'pwanyama',
            role: 'Department Supervisor',
          },
        } as unknown as UserContextValue
      }
    >
      <SignDialog
        open
        certificate={staffCertificate({ status: 'awaiting_officer' })}
        as={as}
        onClose={onClose}
        onSigned={onSigned}
      />
    </UserContext.Provider>
  );
  return { onSigned, onClose };
}

/** The form the dialog posted, once it has posted one. */
async function sentForm(): Promise<FormData> {
  await waitFor(() => expect(post).toHaveBeenCalled());
  return post.mock.calls[0][1] as FormData;
}

beforeEach(() => {
  stubCanvas();
  post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: staffCertificate() });
});

afterEach(() => {
  cleanup();
});

describe('SignDialog', () => {
  it('signs by drawing and needs the confirmation tick first', async () => {
    const { onSigned } = renderDialog();
    const pad = screen.getByTestId('signature-pad');
    const submit = screen.getByTestId('sign-submit');

    // Nothing on the pad yet: there is nothing to sign with.
    expect(submit).toBeDisabled();

    fireEvent.pointerDown(pad, { clientX: 12, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(pad, { clientX: 40, clientY: 30, pointerId: 1 });
    fireEvent.pointerUp(pad, { clientX: 40, clientY: 30, pointerId: 1 });

    // Ink is on the pad, but the signer has not confirmed the work above.
    expect(submit).toBeDisabled();

    await userEvent.click(screen.getByTestId('sign-confirm'));
    expect(submit).toBeEnabled();
    await userEvent.click(submit);

    const form = await sentForm();
    expect(form.get('method')).toBe('drawn');
    expect(form.get('confirm')).toBe('1');
    expect(form.get('image')).toBeInstanceOf(Blob);
    await waitFor(() => expect(onSigned).toHaveBeenCalled());
  });

  it('takes the ink away again with Clear', async () => {
    renderDialog();
    const pad = screen.getByTestId('signature-pad');
    fireEvent.pointerDown(pad, { clientX: 12, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(pad, { clientX: 40, clientY: 30, pointerId: 1 });
    fireEvent.pointerUp(pad, { clientX: 40, clientY: 30, pointerId: 1 });
    await userEvent.click(screen.getByTestId('sign-confirm'));
    expect(screen.getByTestId('sign-submit')).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByTestId('sign-submit')).toBeDisabled();
  });

  it('signs by typing the name in the script face', async () => {
    const { onSigned } = renderDialog();
    await userEvent.click(screen.getByRole('tab', { name: 'Type' }));

    const field = screen.getByTestId('sign-typed-name');
    await userEvent.clear(field);
    expect(screen.getByTestId('sign-submit')).toBeDisabled();
    await userEvent.type(field, 'Peter Wanyama');
    expect(screen.getByTestId('sign-typed-preview')).toHaveTextContent('Peter Wanyama');

    // Still refused: the tick is what turns it into a signature.
    expect(screen.getByTestId('sign-submit')).toBeDisabled();
    await userEvent.click(screen.getByTestId('sign-confirm'));
    await userEvent.click(screen.getByTestId('sign-submit'));

    const form = await sentForm();
    expect(form.get('method')).toBe('typed');
    expect(form.get('typed_name')).toBe('Peter Wanyama');
    expect(form.get('image')).toBeNull();
    await waitFor(() => expect(onSigned).toHaveBeenCalled());
  });

  it('signs by uploading a picture, and previews it first', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderDialog();
    await user.click(screen.getByRole('tab', { name: 'Upload' }));

    const picture = new File([new Uint8Array(64)], 'sign.png', { type: 'image/png' });
    await user.upload(screen.getByTestId('sign-upload'), picture);

    expect(await screen.findByAltText('The signature you chose')).toBeInTheDocument();
    await user.click(screen.getByTestId('sign-confirm'));
    await user.click(screen.getByTestId('sign-submit'));

    const form = await sentForm();
    expect(form.get('method')).toBe('uploaded');
    expect(form.get('image')).toBeInstanceOf(Blob);
  });

  it('refuses a file that is not a PNG or JPEG', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderDialog();
    await user.click(screen.getByRole('tab', { name: 'Upload' }));

    await user.upload(
      screen.getByTestId('sign-upload'),
      new File(['hello'], 'notes.txt', { type: 'text/plain' })
    );

    expect(screen.getByRole('alert')).toHaveTextContent('not a PNG or JPEG picture');
    expect(screen.getByTestId('sign-submit')).toBeDisabled();
  });

  it('refuses a picture larger than 1 MB', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderDialog();
    await user.click(screen.getByRole('tab', { name: 'Upload' }));

    const huge = new File([new Uint8Array(MAX_SIGNATURE_BYTES + 1)], 'big.png', {
      type: 'image/png',
    });
    await user.upload(screen.getByTestId('sign-upload'), huge);

    expect(screen.getByRole('alert')).toHaveTextContent('larger than 1 MB');
    expect(screen.getByTestId('sign-submit')).toBeDisabled();
  });

  it('sends the work back for follow-up only once a reason is given', async () => {
    renderDialog('supervisor');
    const submit = screen.getByTestId('sign-submit');

    expect(screen.getByTestId('sign-comment')).toBeInTheDocument();
    expect(screen.getByLabelText('Work completed satisfactorily')).toBeChecked();

    await userEvent.click(screen.getByTestId('sign-needs-follow-up'));
    expect(submit).toHaveTextContent('Return for changes');
    // A return needs no signature, but it does need a reason.
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByTestId('sign-comment'), 'The gutter board still leaks.');
    expect(submit).toBeEnabled();
    await userEvent.click(submit);

    const form = await sentForm();
    expect(form.get('satisfactory')).toBe('0');
    expect(form.get('comment')).toBe('The gutter board still leaks.');
    expect(form.get('method')).toBe('typed');
  });

  it('shows the backend message when the person may not sign', async () => {
    post.mockRejectedValueOnce(
      rejectWith(403, 'You cannot sign this certificate at this stage.')
    );
    renderDialog('supervisor');

    await userEvent.click(screen.getByRole('tab', { name: 'Type' }));
    // A reviewer must say something about the work before the pen is offered.
    await userEvent.type(screen.getByTestId('sign-comment'), 'Checked the gutter.');
    await userEvent.click(screen.getByTestId('sign-confirm'));
    await userEvent.click(screen.getByTestId('sign-submit'));

    expect(await screen.findByTestId('sign-error')).toHaveTextContent(
      'You cannot sign this certificate at this stage.'
    );
  });
});
