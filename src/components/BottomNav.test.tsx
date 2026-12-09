import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { BottomNav } from './BottomNav';
import { bottomNavForRole } from './navItems';
import { readFileSync } from 'node:fs';

vi.mock('../hooks/useMediaQuery', () => ({ useMediaQuery: () => false }));
vi.mock('../context/AppDataContext', () => ({
  useNotifications: () => ({ unreadCount: 0 }),
}));

let waitingToSign = 0;
vi.mock('../hooks/useAwaitingCertificates', () => ({
  useAwaitingCertificates: () => ({ items: [], count: waitingToSign }),
}));

let role = 'Staff';
vi.mock('../context/UserContext', () => ({
  useOptionalUser: () => ({ profile: { role } }),
}));

afterEach(() => {
  waitingToSign = 0;
  cleanup();
});

const labels = () =>
  screen
    .getAllByRole('link')
    .map((link) => link.getAttribute('aria-label'));

function show(forRole: string) {
  role = forRole;
  return render(
    <MemoryRouter>
      <BottomNav />
    </MemoryRouter>
  );
}

describe('the phone bar', () => {
  it('keeps the three basics for people who only raise tickets', () => {
    show('Staff');
    expect(labels()).toEqual(['Home', 'My tickets', 'Notifications']);
  });

  it('puts the queue in an officer\'s reach', () => {
    show('Campus Action Officer');
    expect(labels()).toEqual(['Home', 'Queue', 'My tickets', 'Certificates', 'Notifications']);
  });

  it('gives a supervisor the dashboard and the queue', () => {
    show('Department Supervisor');
    expect(labels()).toEqual(['Home', 'Dashboard', 'Queue', 'Certificates', 'Notifications']);
  });

  it('gives a department head the dashboard and escalations', () => {
    show('Department Head');
    expect(labels()).toEqual([
      'Home',
      'Dashboard',
      'Escalated',
      'Certificates',
      'Notifications',
    ]);
  });

  it('gives an administrator the admin dashboard and the tickets', () => {
    show('Administrator');
    expect(labels()).toEqual(['Home', 'Dashboard', 'Tickets', 'Certificates', 'Notifications']);
  });

  it('points every certificate link at the certificates page', () => {
    for (const each of [
      'Campus Action Officer',
      'Department Supervisor',
      'Department Head',
      'Administrator',
    ]) {
      const certificates = bottomNavForRole(each).filter(
        (item) => item.label === 'Certificates'
      );
      expect(certificates).toHaveLength(1);
      expect(certificates[0].to).toBe('/certificates');
    }
  });

  it('badges Certificates in red with how many signatures are waiting', () => {
    waitingToSign = 12;
    show('Campus Action Officer');

    const badge = screen.getByTestId('bottom-nav-certificates-badge');
    expect(badge).toHaveTextContent('9+');
    // The count is announced, not only drawn.
    expect(screen.getByRole('link', { name: 'Certificates' })).toHaveTextContent(
      '12 waiting for your signature'
    );
  });

  it('draws no certificate badge when nothing is waiting', () => {
    waitingToSign = 0;
    show('Campus Action Officer');

    expect(screen.queryByTestId('bottom-nav-certificates-badge')).toBeNull();
  });

  it('falls back to the basics for a role it does not know', () => {
    show('Wizard');
    expect(labels()).toEqual(['Home', 'My tickets', 'Notifications']);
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

  it('uses equal-width single-line items and shortens My tickets below 360px', () => {
    show('Campus Action Officer');
    const tickets = screen.getByRole('link', { name: 'My tickets' });
    expect(tickets.querySelector('.nav-item__label-full')).toHaveTextContent(
      'My tickets'
    );
    expect(tickets.querySelector('.nav-item__label-short')).toHaveTextContent(
      'Tickets'
    );

    const self = decodeURIComponent(import.meta.url.replace(/^file:\/\//, ''));
    const dir = self.slice(0, self.lastIndexOf('/')).replace(/^\/(?=[A-Za-z]:)/, '');
    const css = readFileSync(`${dir}/BottomNav.css`, 'utf8').replace(/\r\n/g, '\n');
    const itemStart = css.indexOf('\n.nav-item {');
    const itemRule = css.slice(itemStart, css.indexOf('}', itemStart));
    const labelStart = css.indexOf('\n.nav-item__label {');
    const labelRule = css.slice(labelStart, css.indexOf('}', labelStart));

    expect(itemRule).toContain('flex: 1 1 0');
    expect(itemRule).toContain('min-width: 0');
    expect(itemRule).toContain('min-height: 64px');
    expect(labelRule).toContain('white-space: nowrap');
    expect(css).toContain('width: 100vw');
    expect(css).toContain('@media (max-width: 359px)');
    expect(css).toContain('.nav-item__label-full');
    expect(css).toContain('.nav-item__label-short');
  });
});
