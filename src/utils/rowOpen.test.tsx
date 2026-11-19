import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { rowOpen } from './rowOpen';

afterEach(cleanup);

function renderRow(onOpen: () => void, onInner = vi.fn()) {
  render(
    <table>
      <tbody>
        <tr data-testid="row" {...rowOpen(onOpen)}>
          <td>INC-1</td>
          <td>
            <button type="button" onClick={onInner}>
              Self assign
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  );
  return { row: screen.getByTestId('row'), onInner };
}

describe('rowOpen', () => {
  it('opens the ticket when the row is clicked', () => {
    const onOpen = vi.fn();
    const { row } = renderRow(onOpen);
    fireEvent.click(row.querySelector('td')!);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('leaves a button inside the row alone', () => {
    const onOpen = vi.fn();
    const { onInner } = renderRow(onOpen);
    fireEvent.click(screen.getByRole('button', { name: 'Self assign' }));
    expect(onInner).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('opens from the keyboard with Enter or Space, and can be focused', () => {
    const onOpen = vi.fn();
    const { row } = renderRow(onOpen);
    expect(row).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(row, { key: 'Enter' });
    fireEvent.keyDown(row, { key: ' ' });
    fireEvent.keyDown(row, { key: 'a' });
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it('ignores keys pressed inside a field in the row', () => {
    const onOpen = vi.fn();
    const { onInner } = renderRow(onOpen);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Self assign' }), { key: 'Enter' });
    expect(onOpen).not.toHaveBeenCalled();
    expect(onInner).not.toHaveBeenCalled();
  });
});
