import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Team } from './Team';

describe('Team', () => {
  it('shows an empty state instead of mock officer profiles', () => {
    render(<Team />);

    expect(
      screen.getByRole('heading', { name: 'Campus Action Officers' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('No campus action officers are configured yet.')
    ).toBeInTheDocument();
    expect(screen.queryByTestId('team-card-t1')).not.toBeInTheDocument();
  });
});
