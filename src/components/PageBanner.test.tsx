import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../context/AppProviders';
import { installApiMock } from '../test/apiMock';
import { SideNavProvider } from './SideNav';
import { PageBanner } from './PageBanner';

beforeEach(() => installApiMock());
afterEach(cleanup);

describe('PageBanner', () => {
  it('shows the title, the line under it and the actions', () => {
    render(
      <MemoryRouter>
        <AppProviders>
        <SideNavProvider>
          <PageBanner
            title="Catalogue management"
            subtitle="Add or edit categories."
            actions={<button type="button">Back to dashboard</button>}
          />
        </SideNavProvider>
        </AppProviders>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Catalogue management' })).toBeInTheDocument();
    expect(screen.getByText('Add or edit categories.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back to dashboard' })).toBeInTheDocument();
  });

  it('works without a subtitle or actions', () => {
    render(
      <MemoryRouter>
        <AppProviders>
        <SideNavProvider>
          <PageBanner title="SLA Configuration" />
        </SideNavProvider>
        </AppProviders>
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { name: 'SLA Configuration' })).toBeInTheDocument();
  });
});
