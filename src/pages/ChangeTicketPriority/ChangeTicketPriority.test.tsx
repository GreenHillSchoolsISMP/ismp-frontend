import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { INITIAL_INCIDENTS } from '../../data/mockData';
import { ChangeTicketPriority } from './ChangeTicketPriority';

afterEach(cleanup);

describe('Change Ticket Priority', () => {
  it('allows selecting a priority from the dropdown', () => {
    render(
      <MemoryRouter initialEntries={['/change-ticket-priority']}>
        <ChangeTicketPriority />
      </MemoryRouter>,
    );

    const incident = INITIAL_INCIDENTS[0];
    const row = screen.getByTestId(`priority-row-${incident.id}`);
    const prioritySelect = within(row).getByRole('combobox', {
      name: `Change priority for ${incident.id}`,
    });

    expect(prioritySelect).toHaveValue(incident.priority);
    expect(within(prioritySelect).getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Critical',
      'High',
      'Medium',
      'Low',
    ]);

    fireEvent.change(prioritySelect, { target: { value: 'Medium' } });

    expect(prioritySelect).toHaveValue('Medium');
    expect(row.querySelector('.gh-badge')).toHaveTextContent('Medium');
    expect(screen.getByText(`${incident.id} priority set to Medium`, { exact: false })).toBeInTheDocument();
  });
});
