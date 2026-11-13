import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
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
import { LOAD_ERROR_MESSAGE, useDepartments } from './hooks/useCatalogue';
import { CategoriesScreen } from './pages/PublicReport/components/CategoriesScreen';
import { CategoryMenu } from './components/ReportForm/parts/CategoryMenu';
import { ChoiceModal } from './pages/PublicReport/components/modals/ChoiceModal';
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
  ['Department of Sickbay', 'Eighth department'],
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
  departments?: DepartmentDto[];
  /** Serves one subcategory so a form can get past its first step. */
  withSubcategory?: boolean;
}

function installBackend(options: BackendOptions = {}) {
  vi.spyOn(apiClient, 'get').mockImplementation((async (url: string) => {
    if (url === '/departments/') {
      if (options.failDepartments) throw new Error('Network Error');
      return { data: options.departments ?? DEPARTMENTS };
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
      return {
        data: options.withSubcategory
          ? [
              {
                id: 5,
                name: 'Power cut',
                category: 2,
                category_name: 'Utilities',
                department: 1,
                department_name: 'Alpha',
                priority: 'P2',
                sla: '24 hours',
                description: '',
              },
            ]
          : [],
      };
    }
    if (url === '/incident-title-options/') return { data: [] };
    throw new Error(`Unmocked API GET: ${url}`);
  }) as never);
}

/** Answers step 1 of a form with a typed title and presses Next. */
async function reachCampusStep(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole('option', { name: 'Power cut' });
  await user.selectOptions(screen.getByLabelText(/Subcategory/), '5');
  await user.selectOptions(screen.getByLabelText(/Incident Title/), 'Others');
  await user.type(
    screen.getByLabelText('Your incident title'),
    'Power cut in the hall'
  );
  await user.click(screen.getByRole('button', { name: 'Next' }));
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

  it('shows the specific kitchen and first-aid photos on department cards', async () => {
    installBackend();
    const { container } = renderStaffPage();

    const cateringCard = await screen.findByRole('button', {
      name: /Catering Services/,
    });
    const sickbayCard = await screen.findByRole('button', {
      name: /Department of Sickbay/,
    });

    expect(cateringCard.querySelector('img')?.getAttribute('src')).toContain(
      'kitchen'
    );
    expect(sickbayCard.querySelector('img')?.getAttribute('src')).toContain(
      'First%20Aid%20Room'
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
    const user = userEvent.setup();
    installBackend({ withSubcategory: true });
    renderWithProviders(<ReportForm departmentId="1" />);
    await reachCampusStep(user);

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
    const user = userEvent.setup();
    installBackend({ withSubcategory: true });
    renderWithProviders(
      <ReportForm
        variant="public"
        department={PUBLIC_DEPARTMENT}
        onBack={vi.fn()}
      />
    );
    await reachCampusStep(user);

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
    const user = userEvent.setup();
    installBackend({ failCampuses: true, withSubcategory: true });
    renderWithProviders(<ReportForm departmentId="1" />);
    await reachCampusStep(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      LOAD_ERROR_MESSAGE
    );
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();

    const select = screen.getByLabelText(/Campus/) as HTMLSelectElement;
    expect(within(select).getAllByRole('option')).toHaveLength(1);
    expect(screen.queryByRole('option', { name: /Greenhill Kibuli/ })).toBeNull();
  });
});

/** A `GET /departments/` row, plus the flag the backend may start sending. */
type BackendRow = DepartmentDto & { allow_anonymous?: boolean };

function backendRow(
  id: number,
  name: string,
  allowAnonymous?: boolean
): BackendRow {
  return {
    id,
    name,
    description: `${name} description`,
    short_name: name,
    tagline: `${name} tagline`,
    about: `${name} about`,
    allow_anonymous: allowAnonymous,
  };
}

/** The choice pop-up opened for a team the real catalogue resolved. */
function ChoiceStep({ name }: { name: string }) {
  const { departments } = useDepartments();
  const department = departments.find((row) => row.name === name);

  return (
    <ChoiceModal
      departmentName={department?.name ?? ''}
      allowAnonymous={department?.allowAnonymous ?? false}
      anonymous={false}
      onModeChange={vi.fn()}
      onClose={vi.fn()}
      onContinue={vi.fn()}
    />
  );
}

describe('the anonymous choice is open to every department', () => {
  const SENSITIVE: BackendRow[] = [
    backendRow(1, 'Security'),
    backendRow(2, 'Student Affairs'),
    backendRow(3, 'ICT'),
  ];

  it('enables the anonymous choice for Security and Student Affairs', async () => {
    installBackend({ departments: SENSITIVE });

    const security = renderWithProviders(<ChoiceStep name="Security" />);
    const securityRadio = await screen.findByRole('radio', {
      name: /Stay anonymous/,
    });
    await waitFor(() => expect(securityRadio).toBeEnabled());
    expect(
      screen.getByRole('radio', { name: /Share my details/ })
    ).toBeChecked();
    security.unmount();

    renderWithProviders(<ChoiceStep name="Student Affairs" />);
    const affairsRadio = await screen.findByRole('radio', {
      name: /Stay anonymous/,
    });
    await waitFor(() => expect(affairsRadio).toBeEnabled());
  });

  it('enables it for every team, ICT included', async () => {
    installBackend({ departments: SENSITIVE });

    renderWithProviders(<ChoiceStep name="ICT" />);

    const radio = await screen.findByRole('radio', { name: /Stay anonymous/ });
    await waitFor(() => expect(radio).toBeEnabled());
    expect(screen.queryByText(/aren.t available/)).toBeNull();
  });

  it('enables it even when the backend sends allow_anonymous: false', async () => {
    installBackend({ departments: [backendRow(1, 'Security', false)] });

    renderWithProviders(<ChoiceStep name="Security" />);

    const radio = await screen.findByRole('radio', { name: /Stay anonymous/ });
    await waitFor(() => expect(radio).toBeEnabled());
    expect(screen.queryByText(/aren.t available/)).toBeNull();
  });

  it('keeps the choice out of the staff form', async () => {
    installBackend({ departments: SENSITIVE });

    renderWithProviders(<ReportForm departmentId="1" />);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Report Incident' })
    ).toBeInTheDocument();
    expect(screen.queryByText(/Stay anonymous/)).toBeNull();
    expect(screen.queryByText(/Share my details/)).toBeNull();
    expect(screen.queryByRole('radio', { name: /anonymous/i })).toBeNull();
  });
});
