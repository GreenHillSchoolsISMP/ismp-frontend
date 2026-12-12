import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PageHeader } from './PageHeader';
import { EMPTY_WORK_CONTEXT, readWorkContext } from '../api/context';
import type { ActiveContextDto } from '../api/types';
import { UserContext, type UserContextValue } from '../context/UserContext';
import { FIXTURES } from '../test/apiMock';

/** The active context the server would answer with after switching to ICT. */
const SUPERVISOR: ActiveContextDto = {
  role_code: 'ismp.department_supervisor',
  role_label: 'Department Supervisor',
  selection: 'ONE',
  scope_kind: 'DEPARTMENT',
  placement_ids: [21],
  capabilities: [],
  placements: [
    {
      placement_id: 21,
      role_code: 'ismp.department_supervisor',
      scope_kind: 'DEPARTMENT',
      campus_id: null,
      school_id: null,
      department_id: 1,
      role_label: 'Department Supervisor',
      department: 'ICT',
      campus: null,
      school: null,
      scope_label: 'ICT · All campuses',
      label: 'Department Supervisor · ICT · All campuses',
      is_default: true,
    },
  ],
  placement_id: 21,
  scope_label: 'ICT · All campuses',
  label: 'Department Supervisor · ICT · All campuses',
};

function ShowPath() {
  return <p data-testid="path">{useLocation().pathname}</p>;
}

/** What the account holds: two roles, three places, from the mock backend. */
const MULTI = readWorkContext(FIXTURES.multiRoleContext);

function renderHeader(
  overrides: Partial<UserContextValue> = {},
  path = '/officer'
) {
  const value = {
    isLoggedIn: true,
    initials: 'AM',
    profile: {
      fullName: 'Ama Mensah',
      email: 'ama.mensah@greenhillacademy.ac.ug',
      role: 'Campus Action Officer',
      campus: 'Greenhill Kibuli',
    },
    dto: null,
    workContext: EMPTY_WORK_CONTEXT,
    isSwitchingContext: false,
    switchContext: vi.fn(async () => ({ ok: false as const, message: '' })),
    ...overrides,
  } as unknown as UserContextValue;

  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <UserContext.Provider value={value}>
        <PageHeader title="Tickets" />
        <ShowPath />
      </UserContext.Provider>
    </MemoryRouter>
  );

  return { ...view, value };
}

function openMore() {
  fireEvent.click(screen.getByRole('button', { name: 'Settings and more' }));
  return screen.getByRole('dialog', { name: 'Settings and more' });
}

function openRoles() {
  const more = openMore();
  fireEvent.click(within(more).getByRole('button', { name: 'Change roles' }));
  return screen.getByRole('dialog', { name: 'Change roles' });
}

describe('Changing roles', () => {
  afterEach(() => {
    cleanup();
  });

  it('is not offered when the account holds a single assignment', () => {
    renderHeader();

    const more = openMore();

    expect(within(more).queryByRole('button', { name: 'Change roles' })).toBeNull();
  });

  it('lists every assignment the account holds, marking the one in hand', () => {
    renderHeader({ workContext: MULTI });

    const panel = openRoles();

    expect(
      within(panel).getByRole('heading', { name: 'Campus Action Officer' })
    ).toBeInTheDocument();
    expect(
      within(panel).getByRole('heading', { name: 'Department Supervisor' })
    ).toBeInTheDocument();
    const current = within(panel).getByRole('button', {
      name: /ICT · Greenhill Kibuli/,
    });
    expect(current).toHaveAttribute('aria-current', 'true');
    expect(within(current).getByText('Working as')).toBeInTheDocument();
    // The other campus is one click away, and only the default carries a star.
    expect(
      within(panel).getByRole('button', { name: /ICT · Greenhill International/ })
    ).toBeInTheDocument();
    expect(within(panel).getByText('Default')).toBeInTheDocument();
  });

  it('switches to the chosen place and lands on that role’s home page', async () => {
    const switchContext = vi.fn(async () => ({ ok: true as const, context: SUPERVISOR }));
    renderHeader({ workContext: MULTI, switchContext });

    const panel = openRoles();
    fireEvent.click(
      within(panel).getByRole('button', { name: /ICT · All campuses/ })
    );

    expect(switchContext).toHaveBeenCalledWith('ismp.department_supervisor', 21);
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/dashboard'));
    // The change is confirmed on the page it lands on, not the one it left.
    expect(screen.getByRole('status')).toHaveTextContent(
      'You are now working as Department Supervisor · ICT · All campuses.'
    );
    expect(screen.queryByRole('dialog', { name: 'Change roles' })).toBeNull();
  });

  it('stays put and says so when the server refuses the change', async () => {
    const switchContext = vi.fn(async () => ({
      ok: false as const,
      message: 'You cannot work as that role.',
    }));
    renderHeader({ workContext: MULTI, switchContext });

    const panel = openRoles();
    fireEvent.click(
      within(panel).getByRole('button', { name: /ICT · All campuses/ })
    );

    await waitFor(() =>
      expect(within(panel).getByRole('alert')).toHaveTextContent(
        'You cannot work as that role.'
      )
    );
    expect(screen.getByTestId('path')).toHaveTextContent('/officer');
  });
});
