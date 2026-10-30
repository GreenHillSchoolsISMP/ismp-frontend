import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Admindashboard } from './Admindashboard';

afterEach(cleanup);

describe('Admindashboard', () => {
  it('omits procurement metrics and approvals while retaining other controls', () => {
    render(
      <MemoryRouter>
        <Admindashboard />
      </MemoryRouter>
    );

    expect(screen.queryByText(/procurement/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/approval workflows/i)).not.toBeInTheDocument();
    expect(screen.getByText('Sign-off RCA')).toBeInTheDocument();
    expect(screen.getByText('Pending RCA Sign-offs')).toBeInTheDocument();
    expect(screen.getByText('Tier 3 management controls')).toBeInTheDocument();
  });
});
