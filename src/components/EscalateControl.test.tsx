import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup} from '@testing-library/react';
import { afterEach } from 'vitest';
import { UserContext, type UserContextValue } from '../context/UserContext';
import { permissionsFor } from '../utils/permissions';
import { EscalateControl } from './EscalateControl';


const escalateTicket = vi.fn();

vi.mock('../api/officer', () => ({
  escalateTicket: (...args: unknown[]) => escalateTicket(...args),
}));

const httpError = (status: number, data: unknown) =>
  Object.assign(new Error(`Request failed with status ${status}`), {
    isAxiosError: true,
    response: { status, data },
  });

const renderControl = (role: string) => {
  const permissions = permissionsFor(role);
  const value = {
    profile: {
      fullName: 'Grace Achieng',
      username: 'gachieng',
      email: 'grace.achieng@greenhill.ac.ke',
      phone: '',
      campus: 'Main Campus',
      department: 'ICT',
      role,
      bio: '',
      avatar: '',
    },
    dto: { id: 21 },
    permissions,
    can: (permission: string) => permissions.includes(permission as never),
  } as unknown as UserContextValue;

  return render(
    <UserContext.Provider value={value}>
      <EscalateControl ticketNumber="INC-1" />
    </UserContext.Provider>
  );
};

const openForm = () => fireEvent.click(screen.getByTestId('escalate-open-INC-1'));
const typeReason = (text: string) =>
  fireEvent.change(screen.getByTestId('escalate-reason-INC-1'), {
    target: { value: text },
  });
const send = () => fireEvent.click(screen.getByTestId('escalate-submit-INC-1'));

beforeEach(() => {
  escalateTicket.mockReset().mockResolvedValue({ id: 1, tier: 2 });
});

afterEach(cleanup);
describe('EscalateControl', () => {
  it('shows nothing to roles that cannot escalate', () => {
    renderControl('Staff');
    expect(screen.queryByTestId('escalate-open-INC-1')).not.toBeInTheDocument();
  });

  it('asks for a reason before it sends anything', () => {
    renderControl('Campus Action Officer');
    openForm();

    typeReason('   ');
    send();

    expect(screen.getByTestId('escalate-error-INC-1')).toHaveTextContent(
            'Add a reason before escalating.'
    );
    expect(escalateTicket).not.toHaveBeenCalled();
  });

    it('marks the reason box invalid, focuses it, and clears when typing', () => {
    renderControl('Campus Action Officer');
    openForm();
    send();

    const box = screen.getByTestId('escalate-reason-INC-1');
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(box).toHaveFocus();

    typeReason('Need help');
    expect(box).toHaveAttribute('aria-invalid', 'false');
    expect(screen.queryByTestId('escalate-error-INC-1')).not.toBeInTheDocument();
  });

  it('escalates an officer to Tier 2 with the trimmed reason', async () => {
    renderControl('Campus Action Officer');
    openForm();

    typeReason('  Cannot fix this alone  ');
    send();

    await waitFor(() =>
      expect(escalateTicket).toHaveBeenCalledWith('INC-1', 'Cannot fix this alone', undefined)
    );
    expect(await screen.findByTestId('escalate-done-INC-1')).toHaveTextContent(
      'Escalated to Tier 2. Your department supervisors have been told.'
    );
  });

  it('escalates a supervisor to Tier 3', async () => {
    renderControl('Department Supervisor');
    openForm();

    expect(screen.queryByTestId('escalate-tier-INC-1')).not.toBeInTheDocument();
    typeReason('Needs budget approval');
    send();

    expect(await screen.findByTestId('escalate-done-INC-1')).toHaveTextContent(
      'Escalated to Tier 3. The department head and administrators have been told.'
    );
  });

  it('lets an administrator choose the tier', async () => {
    renderControl('Administrator');
    openForm();

    fireEvent.change(screen.getByTestId('escalate-tier-INC-1'), {
      target: { value: '3' },
    });
    typeReason('Urgent');
    send();

    await waitFor(() =>
      expect(escalateTicket).toHaveBeenCalledWith('INC-1', 'Urgent', 3)
    );
  });

  it('shows the backend message when the ticket is already escalated', async () => {
    escalateTicket.mockRejectedValue(
      httpError(409, { detail: 'This ticket has already been escalated to Tier 2.' })
    );
    renderControl('Campus Action Officer');
    openForm();

    typeReason('Again');
    send();

    expect(await screen.findByTestId('escalate-error-INC-1')).toHaveTextContent(
      'This ticket has already been escalated to Tier 2.'
    );
    expect(screen.queryByTestId('escalate-done-INC-1')).not.toBeInTheDocument();
    // The form stays open so the person can read the reason and leave.
    expect(screen.getByTestId('escalate-reason-INC-1')).toBeInTheDocument();
  });
});
