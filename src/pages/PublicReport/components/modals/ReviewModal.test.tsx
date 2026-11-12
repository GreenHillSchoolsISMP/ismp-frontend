import type { ComponentProps } from 'react';
import { render, screen, cleanup, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { ReviewModal, type ReviewRow } from './ReviewModal';

type ReviewProps = ComponentProps<typeof ReviewModal>;

const PART_ONE: ReviewRow[] = [
  { label: 'Category', value: 'Loss of Property' },
  { label: 'Subcategory', value: 'Theft' },
  { label: 'Campus', value: 'GreenHill Main — Kasoa' },
];

const PART_TWO: ReviewRow[] = [
  { label: 'Title', value: 'Theft' },
  { label: 'Location', value: 'Block B' },
  { label: 'Description', value: 'The socket in Block B sparked twice.' },
];

const CONTACT = {
  name: 'Mary Nakimuli',
  phone: '+256772123456',
  email: 'mary@example.com',
  role: 'Parent/guardian',
  consent: true,
};

function renderReview(props: Partial<ReviewProps> = {}) {
  const onSubmit = vi.fn();
  const onEdit = vi.fn();
  const onCancel = vi.fn();
  const utils = render(
    <ReviewModal
      partOne={PART_ONE}
      partTwo={PART_TWO}
      attachments={[]}
      anonymous={false}
      contact={CONTACT}
      sending={false}
      error={null}
      onSubmit={onSubmit}
      onEdit={onEdit}
      onCancel={onCancel}
      {...props}
    />
  );
  return { ...utils, onSubmit, onEdit, onCancel };
}

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
});

describe('ReviewModal', () => {
  it('reads both parts back in their own sections', () => {
    renderReview();
    const dialog = screen.getByRole('dialog', { name: 'Review your report' });

    expect(
      within(dialog).getByRole('heading', { level: 3, name: 'Part 1' })
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('heading', { level: 3, name: 'Part 2' })
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('heading', { level: 3, name: 'Who is reporting' })
    ).toBeInTheDocument();

    for (const row of [...PART_ONE, ...PART_TWO]) {
      expect(within(dialog).getByText(row.label)).toBeInTheDocument();
    }
    expect(within(dialog).getByText('Loss of Property')).toBeInTheDocument();
    expect(
      within(dialog).getByText('The socket in Block B sparked twice.')
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('GreenHill Main — Kasoa')
    ).toBeInTheDocument();
  });

  it('is read-only, with nothing to type in', () => {
    renderReview();
    const dialog = screen.getByRole('dialog');

    expect(within(dialog).queryByRole('textbox')).toBeNull();
    expect(within(dialog).queryByRole('combobox')).toBeNull();
    expect(within(dialog).queryByRole('checkbox')).toBeNull();
    expect(within(dialog).queryByRole('radio')).toBeNull();
    expect(dialog.querySelectorAll('input, textarea, select')).toHaveLength(0);
  });

  it('names the attachments that will go with the report', () => {
    renderReview({ attachments: ['socket.jpg', 'report-final.pdf'] });
    const dialog = screen.getByRole('dialog');

    const files = within(dialog).getAllByRole('listitem');
    expect(files.map((item) => item.textContent)).toEqual([
      'socket.jpg',
      'report-final.pdf',
    ]);
  });

  it('says so when nothing is attached', () => {
    renderReview({ attachments: [] });

    expect(screen.getByText('None')).toBeInTheDocument();
  });

  it('reads the details of someone who shared them', () => {
    renderReview();

    expect(screen.getByText('Mary Nakimuli')).toBeInTheDocument();
    expect(screen.getByText('+256772123456')).toBeInTheDocument();
    expect(screen.getByText('mary@example.com')).toBeInTheDocument();
    expect(screen.getByText('Parent/guardian')).toBeInTheDocument();
    expect(screen.getByText('Agreed to be contacted')).toBeInTheDocument();
    expect(screen.queryByText(/Staying anonymous/)).toBeNull();
  });

  it('notes an email that was left out', () => {
    renderReview({ contact: { ...CONTACT, email: '' } });

    expect(screen.getByText('Not given')).toBeInTheDocument();
  });

  it('reads the consent answer as it stands', () => {
    renderReview({ contact: { ...CONTACT, consent: false } });

    expect(screen.getByText('Not agreed')).toBeInTheDocument();
  });

  it('says that an anonymous report carries no details', () => {
    renderReview({ anonymous: true, contact: null });

    expect(screen.getByText(/Staying anonymous/)).toBeInTheDocument();
    expect(screen.queryByText('Mary Nakimuli')).toBeNull();
    expect(screen.queryByText('Agreed to be contacted')).toBeNull();
  });

  it('offers Edit, Cancel and Submit, each doing its own job', async () => {
    const user = userEvent.setup();
    const { onSubmit, onEdit, onCancel } = renderReview();
    const dialog = screen.getByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledTimes(1);

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    await user.click(within(dialog).getByRole('button', { name: /^Submit/ }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('takes Escape as Cancel', async () => {
    const user = userEvent.setup();
    const { onSubmit, onEdit, onCancel } = renderReview();

    await user.keyboard('{Escape}');

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onEdit).not.toHaveBeenCalled();
  });

  it('cannot be pressed twice while the report is on its way', async () => {
    const user = userEvent.setup();
    const { onSubmit, onEdit, onCancel } = renderReview({ sending: true });
    const dialog = screen.getByRole('dialog');

    const send = within(dialog).getByRole('button', { name: /Sending/ });
    expect(send).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Edit' })).toBeDisabled();
    expect(
      within(dialog).getByRole('button', { name: 'Cancel' })
    ).toBeDisabled();

    await user.click(send);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onEdit).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('keeps the review open after a failure, with the reason and a way back', () => {
    const { onSubmit } = renderReview({ error: 'Something went wrong.' });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Something went wrong.'
    );
    expect(screen.getByRole('button', { name: /Try again/ })).toBeInTheDocument();
    expect(screen.getByText('Mary Nakimuli')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('keeps Tab between its three buttons', async () => {
    const user = userEvent.setup();
    renderReview();
    const dialog = screen.getByRole('dialog');
    const edit = within(dialog).getByRole('button', { name: 'Edit' });
    const send = within(dialog).getByRole('button', { name: /^Submit/ });

    send.focus();
    await user.tab();
    expect(edit).toHaveFocus();

    await user.tab({ shift: true });
    expect(send).toHaveFocus();
  });

  it('gives a long description room to wrap, keeping every word', () => {
    const long = `${'The corridor light stayed off for a week. '.repeat(12)}`.trim();
    renderReview({ partTwo: [{ label: 'Description', value: long }] });

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(long)).toBeInTheDocument();
    expect(dialog.querySelectorAll('input, textarea')).toHaveLength(0);
  });

  it('shows each attached photo as a thumbnail', () => {
    Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:review-1'),
      revokeObjectURL: vi.fn(),
    });
    const photo = new File(['photo'], 'leak.png', { type: 'image/png' });
    renderReview({ attachments: ['leak.png'], attachmentFiles: [photo] });

    expect(
      screen.getByRole('button', { name: 'View photo leak.png' })
    ).toBeInTheDocument();
    expect(screen.getByText('leak.png')).toBeInTheDocument();
  });

  it('opens a photo full size with an X that goes back to the review', async () => {
    Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:review-1'),
      revokeObjectURL: vi.fn(),
    });
    const user = userEvent.setup();
    const photo = new File(['photo'], 'leak.png', { type: 'image/png' });
    const { onCancel } = renderReview({
      attachments: ['leak.png'],
      attachmentFiles: [photo],
    });

    await user.click(screen.getByRole('button', { name: 'View photo leak.png' }));

    const viewer = screen.getByRole('dialog', { name: 'Photo: leak.png' });
    expect(within(viewer).getByRole('img', { name: 'leak.png' })).toHaveAttribute(
      'src',
      'blob:review-1'
    );
    expect(within(viewer).getByRole('button', { name: 'Close photo' })).toHaveFocus();

    await user.click(within(viewer).getByRole('button', { name: 'Close photo' }));

    expect(screen.queryByRole('dialog', { name: 'Photo: leak.png' })).toBeNull();
    expect(screen.getByRole('dialog', { name: /Review your report/ })).toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('closes the photo on Escape without closing the review behind it', async () => {
    Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:review-1'),
      revokeObjectURL: vi.fn(),
    });
    const user = userEvent.setup();
    const photo = new File(['photo'], 'leak.png', { type: 'image/png' });
    const { onCancel } = renderReview({
      attachments: ['leak.png'],
      attachmentFiles: [photo],
    });

    await user.click(screen.getByRole('button', { name: 'View photo leak.png' }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: 'Photo: leak.png' })).toBeNull();
    expect(screen.getByRole('dialog', { name: /Review your report/ })).toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();
  });
});
