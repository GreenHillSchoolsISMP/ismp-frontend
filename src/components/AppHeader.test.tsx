import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { ReactElement } from 'react';
import { AppHeader } from './AppHeader';
import { AppProviders } from '../context/AppProviders';
import { installApiMock } from '../test/apiMock';

function renderHeader(element: ReactElement = <AppHeader />) {
  return render(
    <MemoryRouter>
      <AppProviders>{element}</AppProviders>
    </MemoryRouter>
  );
}

describe('AppHeader', () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('keeps the full staff bar for every page that does not trim it', () => {
    renderHeader();

    const header = document.querySelector('.app-header') as HTMLElement;
    expect(header).not.toBeNull();
    // Drawer menu, brand, logo, profile and the ⋮ menu are all still there.
    expect(
      within(header).getByRole('button', { name: 'Open navigation' })
    ).toBeInTheDocument();
    expect(header.querySelector('.app-header__logo')).not.toBeNull();
    expect(within(header).getByText('GreenHill Schools')).toBeInTheDocument();
    expect(within(header).getByText('ISMP')).toBeInTheDocument();
    expect(header.querySelector('.app-header__account')).not.toBeNull();
    expect(
      within(header).getByRole('button', { name: 'More options' })
    ).toBeInTheDocument();
  });

  it('still offers the back arrow when a page asks for it', () => {
    renderHeader(<AppHeader showBack />);

    expect(
      screen.getByRole('button', { name: 'Go back' })
    ).toBeInTheDocument();
  });

  it('can hide the leading buttons and the brand but keep the ⋮ menu', () => {
    renderHeader(<AppHeader hideBrand hideLeading showAvatar={false} />);

    const header = document.querySelector('.app-header') as HTMLElement;
    expect(header).not.toBeNull();
    expect(within(header).getAllByRole('button')).toHaveLength(1);
    expect(
      within(header).getByRole('button', { name: 'More options' })
    ).toBeInTheDocument();
    expect(
      within(header).queryByRole('button', { name: /navigation/i })
    ).not.toBeInTheDocument();
    expect(
      within(header).queryByRole('button', { name: 'Go back' })
    ).not.toBeInTheDocument();
    expect(header.querySelector('.staff-logo')).toBeNull();
    expect(within(header).queryByText('GreenHill Schools')).not.toBeInTheDocument();
    expect(within(header).queryByText('ISMP')).not.toBeInTheDocument();
    expect(within(header).queryByRole('link')).not.toBeInTheDocument();
  });
});
