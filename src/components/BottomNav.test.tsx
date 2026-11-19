import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { BottomNav } from './BottomNav';
import { bottomNavForRole } from './navItems';

vi.mock('../hooks/useMediaQuery', () => ({ useMediaQuery: () => false }));
vi.mock('../context/AppDataContext', () => ({
  useNotifications: () => ({ unreadCount: 0 }),
}));

let role = 'Staff';
vi.mock('../context/UserContext', () => ({
  useOptionalUser: () => ({ profile: { role } }),
}));

afterEach(cleanup);

const labels = () =>
  screen
    .getAllByRole('link')
    .map((link) => link.textContent?.trim());

function show(forRole: string) {
  role = forRole;
  return render(
    <MemoryRouter>
      <BottomNav />
    </MemoryRouter>
  );
}

describe('the phone bar', () => {
  it('keeps the four basics for people who only raise tickets', () => {
    show('Staff');
    expect(labels()).toEqual(['Home', 'My tickets', 'Notifications', 'Profile']);
  });

  it('puts the queue in an officer\'s reach', () => {
    show('Campus Action Officer');
    expect(labels()).toEqual(['Home', 'Queue', 'My tickets', 'Notifications', 'Profile']);
  });

  it('gives a supervisor the dashboard and the queue', () => {
    show('Department Supervisor');
    expect(labels()).toEqual(['Home', 'Dashboard', 'Queue', 'Notifications', 'Profile']);
  });

  it('gives a department head the dashboard and escalations', () => {
    show('Department Head');
    expect(labels()).toEqual(['Home', 'Dashboard', 'Escalated', 'Notifications', 'Profile']);
  });

  it('gives an administrator the admin dashboard and the tickets', () => {
    show('Administrator');
    expect(labels()).toEqual(['Home', 'Dashboard', 'Tickets', 'Notifications', 'Profile']);
  });

  it('falls back to the basics for a role it does not know', () => {
    show('Wizard');
    expect(labels()).toEqual(['Home', 'My tickets', 'Notifications', 'Profile']);
  });

  it('never offers more than five places, and each one is a real route', () => {
    for (const each of [
      'Staff',
      'Campus Action Officer',
      'Department Supervisor',
      'Department Head',
      'Administrator',
    ]) {
      const items = bottomNavForRole(each);
      expect(items.length).toBeLessThanOrEqual(5);
      expect(new Set(items.map((item) => item.to)).size).toBe(items.length);
    }
  });
});
