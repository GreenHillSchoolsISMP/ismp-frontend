import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RoleGuard } from './RoleGuard';
import { RoleProvider } from '../test/RoleProvider';
import {
  ADMIN_PAGE_ROLES,
  DASHBOARD_PAGE_ROLES,
  ESCALATION_PAGE_ROLES,
  OFFICER_PAGE_ROLES,
} from '../utils/roleAccess';

function renderGuard(role: string, roles: string[], page: string) {
  return render(
    <MemoryRouter initialEntries={['/guarded']}>
      <RoleProvider role={role}>
        <Routes>
          <Route
            path="/guarded"
            element={
              <RoleGuard roles={roles} page={page}>
                <p>protected page</p>
              </RoleGuard>
            }
          />
          <Route path="/staff/home" element={<p>home page</p>} />
        </Routes>
      </RoleProvider>
    </MemoryRouter>
  );
}

const ROLE_CASES: {
  role: string;
  officer: boolean;
  dashboard: boolean;
  escalation: boolean;
  admin: boolean;
}[] = [
  { role: 'Staff', officer: false, dashboard: false, escalation: false, admin: false },
  { role: 'Teacher', officer: false, dashboard: false, escalation: false, admin: false },
  { role: 'Student', officer: false, dashboard: false, escalation: false, admin: false },
  { role: 'Parent', officer: false, dashboard: false, escalation: false, admin: false },
  {
    role: 'Campus Action Officer',
    officer: true,
    dashboard: false,
    escalation: false,
    admin: false,
  },
  {
    role: 'Department Supervisor',
    officer: false,
    dashboard: true,
    escalation: true,
    admin: false,
  },
  { role: 'Department Head', officer: false, dashboard: true, escalation: true, admin: false },
  { role: 'Administrator', officer: true, dashboard: true, escalation: true, admin: true },
  {
    role: 'Unrecognized role',
    officer: false,
    dashboard: false,
    escalation: false,
    admin: false,
  },
];

describe('RoleGuard', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  describe('with GreenHill Auth on', () => {
    const signIn = () => vi.stubEnv('VITE_SSO_ENABLED', 'true');

    for (const { role, officer, dashboard, escalation, admin } of ROLE_CASES) {
      it(`${role}: officer ${officer ? 'allowed' : 'refused'}, dashboard ${
        dashboard ? 'allowed' : 'refused'
      }, escalations ${escalation ? 'allowed' : 'refused'}, admin ${
        admin ? 'allowed' : 'refused'
      }`, () => {
        signIn();

        const cases: [string[], boolean, string][] = [
          [OFFICER_PAGE_ROLES, officer, 'the campus queue'],
          [DASHBOARD_PAGE_ROLES, dashboard, 'the dashboard'],
          [ESCALATION_PAGE_ROLES, escalation, 'the escalations'],
          [ADMIN_PAGE_ROLES, admin, 'the admin settings'],
        ];

        for (const [roles, allowed, page] of cases) {
          const { unmount } = renderGuard(role, roles, page);

          if (allowed) {
            expect(screen.getByText('protected page')).toBeInTheDocument();
            expect(screen.queryByRole('alert')).not.toBeInTheDocument();
          } else {
            expect(screen.queryByText('protected page')).not.toBeInTheDocument();
            expect(screen.getByRole('alert')).toHaveTextContent(/No access/i);
            expect(screen.getByRole('alert')).toHaveTextContent(page);
          }

          unmount();
        }
      });
    }

    it('offers a way back to Home from the no-access page', () => {
      signIn();
      renderGuard('Staff', ADMIN_PAGE_ROLES, 'the admin settings');

      fireEvent.click(screen.getByRole('link', { name: 'Go to Home' }));

      expect(screen.getByText('home page')).toBeInTheDocument();
    });
  });

  it('stands aside when GreenHill Auth is off, like the backend', () => {
    vi.stubEnv('VITE_SSO_ENABLED', '');

    renderGuard('Staff', ADMIN_PAGE_ROLES, 'the admin settings');

    expect(screen.getByText('protected page')).toBeInTheDocument();
  });
});
