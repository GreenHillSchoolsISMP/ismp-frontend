import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { FileDrop } from './FileDrop';

afterEach(cleanup);

const photo = new File(['a'], 'cracked-wall.jpg', { type: 'image/jpeg' });
const pdf = new File(['b'], 'timetable.pdf', { type: 'application/pdf' });

describe('FileDrop', () => {
  it('names the area and says it is optional', () => {
    render(<FileDrop files={[]} onChange={vi.fn()} />);

    expect(screen.getByText('Photos or documents')).toBeInTheDocument();
    expect(screen.getByText('optional')).toBeInTheDocument();
    expect(screen.getByText('Add photos or files')).toBeInTheDocument();
    expect(
      screen.getByText('Images or PDF, up to 10 MB each')
    ).toBeInTheDocument();
  });

  it('takes more than one image or PDF at a time', () => {
    const { container } = render(<FileDrop files={[]} onChange={vi.fn()} />);

    const input = container.querySelector('input[type="file"]');
    expect(input).toHaveAttribute('multiple');
    expect(input).toHaveAttribute('accept', 'image/*,.pdf');
  });

  it('reports the chosen files, keeping the ones already there', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<FileDrop files={[photo]} onChange={onChange} />);

    await user.upload(screen.getByLabelText(/Add photos or files/), pdf);

    expect(onChange).toHaveBeenCalledWith([photo, pdf]);
  });

  it('lists the names so the choice is visible', () => {
    render(<FileDrop files={[photo, pdf]} onChange={vi.fn()} />);

    const names = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(names).toEqual(['cracked-wall.jpg', 'timetable.pdf']);
  });

  it('shows no list until something is picked', () => {
    render(<FileDrop files={[]} onChange={vi.fn()} />);

    expect(screen.queryByTestId('file-upload-list')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('confirms the files were attached successfully', () => {
    const { rerender } = render(<FileDrop files={[photo]} onChange={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent(
      '1 file attached successfully'
    );

    rerender(<FileDrop files={[photo, pdf]} onChange={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent(
      '2 files attached successfully'
    );
  });

  it('cancels one attachment and keeps the others', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<FileDrop files={[photo, pdf]} onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Remove cracked-wall.jpg' }));

    expect(onChange).toHaveBeenCalledWith([pdf]);
  });

  it('can cancel the only attachment to leave none', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<FileDrop files={[photo]} onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Remove cracked-wall.jpg' }));

    expect(onChange).toHaveBeenCalledWith([]);
  });

  it('forgets the last pick so the same file can be added again', async () => {
    const user = userEvent.setup();
    const { container } = render(<FileDrop files={[]} onChange={vi.fn()} />);

    await user.upload(screen.getByLabelText(/Add photos or files/), photo);

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input.value).toBe('');
  });
});
