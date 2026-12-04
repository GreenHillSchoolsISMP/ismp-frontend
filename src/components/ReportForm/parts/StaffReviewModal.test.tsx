import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StaffReviewModal } from './StaffReviewModal';

describe('StaffReviewModal attachments', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('opens a document preview and closes it from the preview dialog', () => {
    const createObjectURL = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:request-document');
    const revokeObjectURL = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => undefined);
    const file = new File(['document'], 'request.pdf', {
      type: 'application/pdf',
    });

    render(
      <StaffReviewModal
        open
        rows={[]}
        attachments={[file]}
        sending={false}
        submitLabel="Submit request"
        onEdit={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'request.pdf' }));

    const preview = screen.getByRole('dialog', {
      name: 'Attachment: request.pdf',
    });
    expect(screen.getByTitle('request.pdf')).toHaveAttribute(
      'src',
      'blob:request-document'
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Close attachment' })
    );

    expect(
      screen.queryByRole('dialog', { name: 'Attachment: request.pdf' })
    ).not.toBeInTheDocument();
    expect(preview).not.toBeInTheDocument();
    expect(createObjectURL).toHaveBeenCalledWith(file);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:request-document');
  });
});
