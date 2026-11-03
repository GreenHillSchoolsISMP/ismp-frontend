import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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

describe('DashboardLayout phone navigation drawer', () => {
  const renderLayout = () =>
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardLayout>
          <p>content</p>
        </DashboardLayout>
      </MemoryRouter>
    );

  const drawer = () => document.getElementById('gh-sidebar') as HTMLElement;
  const backdrop = () => document.querySelector('.gh-sidebar-backdrop') as HTMLElement;
  const openMenu = () => fireEvent.click(screen.getByTestId('menu-btn'));

  it('starts closed and the hamburger controls the drawer', () => {
    renderLayout();

    const button = screen.getByTestId('menu-btn');
    expect(button).toHaveAttribute('aria-label', 'Open navigation');
    expect(button).toHaveAttribute('aria-controls', 'gh-sidebar');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(drawer()).not.toHaveClass('is-open');
  });

  it('opens from the hamburger and stops the page behind it scrolling', () => {
    renderLayout();
    openMenu();

    expect(drawer()).toHaveClass('is-open');
    expect(backdrop()).toHaveClass('is-open');
    expect(screen.getByTestId('menu-btn')).toHaveAttribute('aria-expanded', 'true');
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('closes with the close button and restores page scrolling', () => {
    renderLayout();
    openMenu();
    fireEvent.click(screen.getByRole('button', { name: 'Close navigation' }));

    expect(drawer()).not.toHaveClass('is-open');
    expect(document.body.style.overflow).toBe('');
  });

  it('closes on Escape', () => {
    renderLayout();
    openMenu();
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(drawer()).not.toHaveClass('is-open');
  });

  it('closes when the backdrop is tapped', () => {
    renderLayout();
    openMenu();
    fireEvent.click(backdrop());

    expect(drawer()).not.toHaveClass('is-open');
  });

  it('closes after choosing a link', () => {
    renderLayout();
    openMenu();
    fireEvent.click(screen.getByTestId('nav-incidents'));

    expect(drawer()).not.toHaveClass('is-open');
  });

  it('keeps every navigation link available inside the drawer', () => {
    renderLayout();

    expect(screen.getByTestId('nav-dashboard')).toHaveAttribute('href', '/dashboard');
    expect(screen.getByTestId('nav-settings')).toHaveAttribute('href', '/settings');
  });
});
