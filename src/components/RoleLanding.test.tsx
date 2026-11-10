import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { RoleLanding } from './RoleLanding';

function CurrentPath() {
  const { pathname } = useLocation();
  return <p data-testid="current-path">{pathname}</p>;
}

describe('RoleLanding', () => {
  afterEach(cleanup);

  it.each([
    ['Staff', '/staff', 'staff home'],
    ['Teacher', '/staff', 'staff home'],
    ['Student', '/staff', 'staff home'],
    ['Parent', '/staff', 'staff home'],
    ['Campus Action Officer', '/officer', 'officer dashboard'],
    ['Department Supervisor', '/dashboard', 'department dashboard'],
    ['Department Head', '/dashboard', 'department dashboard'],
    ['Administrator', '/admin', 'admin dashboard'],
    ['Unrecognized role', '/staff', 'staff home'],
  ])('routes %s from /staff to %s', (role, destination, page) => {
    render(
      <MemoryRouter initialEntries={['/staff']}>
        <CurrentPath />
        <Routes>
          <Route
            path="/staff"
            element={
              <RoleLanding role={role}>
                <p>staff home</p>
              </RoleLanding>
            }
          />
          <Route path="/officer" element={<p>officer dashboard</p>} />
          <Route path="/dashboard" element={<p>department dashboard</p>} />
          <Route path="/admin" element={<p>admin dashboard</p>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(page)).toBeInTheDocument();
    expect(screen.getByTestId('current-path')).toHaveTextContent(destination);
  });
});
