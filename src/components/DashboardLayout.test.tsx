import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { DashboardLayout, activeKeyForPath } from './DashboardLayout';

afterEach(cleanup);

describe('DashboardLayout', () => {
  it('maps the staff home to the home sidebar item', () => {
    expect(activeKeyForPath('/staff')).toBe('home');
    expect(activeKeyForPath('/dashboard')).toBe('dashboard');
    expect(activeKeyForPath('/requests/123')).toBe('my-requests');
  });

  it('links the sidebar Home item to the staff home', () => {
    render(
      <MemoryRouter initialEntries={['/staff']}>
        <DashboardLayout>
          <p>content</p>
        </DashboardLayout>
      </MemoryRouter>
    );

    const home = screen.getByTestId('nav-home');
    expect(home).toHaveAttribute('href', '/staff');
    expect(home).toHaveAttribute('aria-current', 'page');
  });
});
