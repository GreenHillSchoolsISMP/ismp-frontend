import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { apiClient } from './api/client';
import type {
  CampusDto,
  DepartmentDto,
  PopularDepartmentDto,
} from './api/types';
import type { Department } from './data/departments';
import { LOAD_ERROR_MESSAGE } from './hooks/useCatalogue';
import { CategoriesScreen } from './pages/PublicReport/components/CategoriesScreen';
import { CategoryMenu } from './components/ReportForm/parts/CategoryMenu';
import { IncidentCategories } from './pages/IncidentCategories/IncidentCategories';
import { ReportForm } from './components/ReportForm/ReportForm';

vi.mock('./components/AppHeader', () => ({ AppHeader: () => null }));
vi.mock('./components/BottomNav', () => ({ BottomNav: () => null }));

/**
 * The backend owns the catalogue. These tests serve nine departments (one with
 * no matching artwork) and four campuses, and check every surface renders all
 * of them — and only them — with no bundled sample data in sight.
 */

const DEPARTMENTS: DepartmentDto[] = [
  ['Alpha', 'First department'],
  ['Bravo', 'Second department'],
  ['Charlie', 'Third department'],
  ['Delta', 'Fourth department'],
  ['Echo', 'Fifth department'],
  ['Foxtrot', 'Sixth department'],
  ['Golf', 'Seventh department'],
  ['Hotel', 'Eighth department'],
  ['Catering Services', 'Meals and dining halls'],
].map(([name, description], index) => ({
  id: index + 1,
  name,
  description,
  short_name: name,
  tagline: `${name} tagline`,
  about: `${name} about`,
}));

const CAMPUSES: CampusDto[] = [
  { id: 1, name: 'North Campus', location: 'Ntinda' },
  { id: 2, name: 'South Campus', location: 'Kabalagala' },
  { id: 3, name: 'East Campus', location: 'Bugolobi' },
  { id: 4, name: 'West Campus', location: 'Lubowa' },
];

const POPULAR: PopularDepartmentDto[] = [
  {
    id: 1,
    name: 'Alpha',
    short_name: 'Alpha',
    tagline: 'First department',
    description: 'First department',
  },
  {
    id: 3,
    name: 'Charlie',
    short_name: 'Charlie',
    tagline: 'Third department',
    description: 'Third department',
  },
];

const PUBLIC_DEPARTMENT: Department = {
  id: '1',
  name: 'Alpha',
  description: 'First department',
  shortName: 'Alpha',
  image: '',
  tagline: 'Alpha tagline',
  about: '',
  faqs: [],
  icon: Shield,
  allowAnonymous: false,
};

interface BackendOptions {
  failDepartments?: boolean;
  failCampuses?: boolean;
  failPopular?: boolean;
}

function installBackend(options: BackendOptions = {}) {
  vi.spyOn(apiClient, 'get').mockImplementation((async (url: string) => {
    if (url === '/departments/') {
      if (options.failDepartments) throw new Error('Network Error');
      return { data: DEPARTMENTS };
    }
    if (url === '/campuses/') {
      if (options.failCampuses) throw new Error('Network Error');
      return { data: CAMPUSES };
    }
    if (url === '/departments/popular/') {
      if (options.failPopular) throw new Error('Network Error');
      return { data: POPULAR };
    }
    if (url === '/faqs/' || url === '/faqs/popular/') return { data: {} };
    if (url.startsWith('/departments/') && url.endsWith('/subcategories/')) {
      return { data: [] };
    }
    throw new Error(`Unmocked API GET: ${url}`);
  }) as never);
}

function renderWithProviders(element: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>
  );
}

function renderStaffPage() {
  return renderWithProviders(
    <MemoryRouter initialEntries={['/report-incident']}>
      <IncidentCategories mode="incident" />
    </MemoryRouter>
  );
}

async function expectAllDepartments(root: HTMLElement) {
  for (const department of DEPARTMENTS) {
    expect(
      (await within(root).findAllByText(department.name)).length
    ).toBeGreaterThan(0);
  }
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('department lists come from the backend', () => {
  it('shows every department on the public categories screen', async () => {
    installBackend();
    renderWithProviders(
      <CategoriesScreen onBack={vi.fn()} onPick={vi.fn()} />
    );

    await expectAllDepartments(document.body);
    expect(screen.getByText('Meals and dining halls')).toBeInTheDocument();
  });

  it('shows every department on the staff incident categories page', async () => {
    installBackend();
    renderStaffPage();

    await expectAllDepartments(document.body);
  });

  it('gives a department without artwork the default photo', async () => {
    installBackend();
    const { container } = renderStaffPage();

    const card = await screen.findByRole('button', {
      name: /Catering Services/,
    });

    expect(card.querySelector('img')?.getAttribute('src')).toContain(
      'administration'
    );
    expect(container.querySelectorAll('.category-card')).toHaveLength(9);
  });

  it('lists every department in both category dropdowns', async () => {
    const user = userEvent.setup();
    installBackend();

    const staff = renderWithProviders(<ReportForm departmentId="1" />);
    await user.click(await screen.findByTitle('Change category'));
    expect(
      within(await screen.findByRole('listbox')).getAllByRole('option')
    ).toHaveLength(9);
    staff.unmount();

    renderWithProviders(
      <ReportForm
        variant="public"
        department={PUBLIC_DEPARTMENT}
        onBack={vi.fn()}
      />
    );
    await user.click(await screen.findByTitle('Change category'));
    expect(
      within(await screen.findByRole('listbox')).getAllByRole('option')
    ).toHaveLength(9);
  });

  it('uses popular data only for the Popular row', async () => {
    installBackend();
    const { container } = renderStaffPage();

    await screen.findByText('Popular Category');

    const popular = container.querySelector('.categories-popular');
    const all = container.querySelector('.categories-grid');
    expect(popular).not.toBeNull();
    expect(all).not.toBeNull();
    expect(
      within(popular as HTMLElement)
        .getAllByRole('button')
        .map((button) => button.textContent)
    ).toEqual(['Alpha', 'Charlie']);
    expect(within(all as HTMLElement).getAllByRole('button')).toHaveLength(9);
  });
});

describe('campus dropdowns come from the backend', () => {
  it('shows every campus in the staff form', async () => {
    installBackend();
    renderWithProviders(<ReportForm departmentId="1" />);

    await screen.findByRole('option', { name: 'North Campus — Ntinda' });

    const select = screen.getByLabelText(/Campus/) as HTMLSelectElement;
    expect(within(select).getAllByRole('option')).toHaveLength(CAMPUSES.length + 1);
    CAMPUSES.forEach((campus) => {
      expect(
        screen.getByRole('option', {
          name: `${campus.name} — ${campus.location}`,
        })
      ).toBeInTheDocument();
    });
  });

  it('shows every campus in the public form', async () => {
    installBackend();
    renderWithProviders(
      <ReportForm
        variant="public"
        department={PUBLIC_DEPARTMENT}
        onBack={vi.fn()}
      />
    );

    await screen.findByRole('option', { name: 'West Campus — Lubowa' });

    const select = screen.getByLabelText('Campus') as HTMLSelectElement;
    expect(within(select).getAllByRole('option')).toHaveLength(CAMPUSES.length + 1);
  });
});

describe('failed requests show a retry instead of sample data', () => {
  it('offers a retry on the public categories screen', async () => {
    const user = userEvent.setup();
    installBackend({ failDepartments: true });
    renderWithProviders(
      <CategoriesScreen onBack={vi.fn()} onPick={vi.fn()} />
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      LOAD_ERROR_MESSAGE
    );
    expect(screen.queryByText('Facilities Management')).toBeNull();
    expect(screen.queryByText('Transport')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    const departmentCalls = vi
      .mocked(apiClient.get)
      .mock.calls.filter(([url]) => url === '/departments/');
    expect(departmentCalls).toHaveLength(2);
  });

  it('offers a retry on the staff incident categories page', async () => {
    installBackend({ failDepartments: true, failPopular: true });
    renderStaffPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      LOAD_ERROR_MESSAGE
    );
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByText('Facilities Management')).toBeNull();
    expect(screen.queryByText('Boarding & Pastoral')).toBeNull();
    expect(screen.queryByText('Popular Category')).toBeNull();
  });

  it('offers a retry inside the category dropdown', async () => {
    const user = userEvent.setup();
    installBackend({ failDepartments: true });
    renderWithProviders(
      <CategoryMenu
        chipClassName="chip"
        labelClassName="label"
        valueClassName="value"
        onPick={vi.fn()}
      />
    );

    await user.click(screen.getByTitle('Change category'));

    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getByRole('alert')).toHaveTextContent(
      LOAD_ERROR_MESSAGE
    );
    expect(
      within(listbox).getByRole('button', { name: 'Try again' })
    ).toBeInTheDocument();
    expect(within(listbox).queryAllByRole('option')).toHaveLength(0);
  });

  it('offers a retry instead of fallback campuses in the staff form', async () => {
    installBackend({ failCampuses: true });
    renderWithProviders(<ReportForm departmentId="1" />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      LOAD_ERROR_MESSAGE
    );
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();

    const select = screen.getByLabelText(/Campus/) as HTMLSelectElement;
    expect(within(select).getAllByRole('option')).toHaveLength(1);
    expect(screen.queryByRole('option', { name: /Greenhill Kibuli/ })).toBeNull();
  });
});
