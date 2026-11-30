import { cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import { AdminCatalogue } from './AdminCatalogue';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 20_000 });

/**
 * A small stand-in for the backend that remembers what is added, so each test
 * can follow a real sequence: add something, then see it, then build on it.
 * It answers the same URLs as the real API.
 */
interface FakeDb {
  departments: Record<string, unknown>[];
  categories: Record<string, unknown>[];
  subcategories: Record<string, unknown>[];
  serviceCategories: Record<string, unknown>[];
  serviceSubcategories: Record<string, unknown>[];
  services: Record<string, unknown>[];
  incidentTitles: Record<string, unknown>[];
  serviceTitles: Record<string, unknown>[];
  nextId: number;
  posts: { url: string; body: unknown }[];
}

function freshDb(): FakeDb {
  return {
    departments: [
      {
        id: 1,
        name: 'ICT',
        short_name: 'ICT',
        description: 'Devices and networks',
        tagline: '',
        about: '',
        image_url: null,
      },
    ],
    categories: [{ id: 10, name: 'ICT', description: '', department: 1, department_name: 'ICT' }],
    subcategories: [
      {
        id: 100,
        name: 'Network Outage',
        priority: 'P1',
        sla: '2-4 hours',
        description: '',
        category: 10,
        is_active: true,
      },
    ],
    serviceCategories: [{ id: 71, name: 'ICT', description: '', department: 1 }],
    serviceSubcategories: [{ id: 501, name: 'Devices & Hardware', service_category: 71 }],
    services: [],
    incidentTitles: [],
    serviceTitles: [],
    nextId: 1000,
    posts: [],
  };
}

let db: FakeDb;

const notFound = (url: string) =>
  Object.assign(new Error(`Unmocked ${url}`), {
    isAxiosError: true,
    response: { status: 404, data: { detail: `Unmocked ${url}` } },
  });

const refuse = (data: unknown) =>
  Object.assign(new Error('Bad request'), {
    isAxiosError: true,
    response: { status: 400, data },
  });

function install() {
  db = freshDb();

  vi.spyOn(apiClient, 'get').mockImplementation((async (
    url: string,
    config?: { params?: Record<string, string | number> }
  ) => {
    const params = config?.params ?? {};
    // A copy each time, as a real response would be.
    if (url === '/departments/') return { data: [...db.departments] };
    if (url === '/faqs/') return { data: {} };
    if (url === '/categories/') {
      return { data: db.categories.filter((row) => String(row.department) === String(params.department)) };
    }
    let match = url.match(/^\/categories\/(\d+)\/subcategories\/$/);
    if (match) {
      return { data: db.subcategories.filter((row) => String(row.category) === match![1]) };
    }
    if (url === '/service-categories/') return { data: [...db.serviceCategories] };
    match = url.match(/^\/service-categories\/(\d+)\/subcategories\/$/);
    if (match) {
      return {
        data: db.serviceSubcategories.filter((row) => String(row.service_category) === match![1]),
      };
    }
    if (url === '/services/') {
      return {
        data: db.services.filter(
          (row) => !params.department || String(row.department) === String(params.department)
        ),
      };
    }
    if (url === '/incident-title-options/') {
      return {
        data: db.incidentTitles.filter((row) => String(row.subcategory) === String(params.subcategory)),
      };
    }
    if (url === '/service-title-options/') {
      return {
        data: db.serviceTitles.filter((row) => String(row.service) === String(params.service)),
      };
    }
    throw notFound(url);
  }) as never);

  vi.spyOn(apiClient, 'post').mockImplementation((async (url: string, body: unknown) => {
    db.posts.push({ url, body });
    const json = body as Record<string, unknown>;

    if (url === '/departments/') {
      // With a picture the body is a form; without one it is plain JSON.
      const field = (key: string) =>
        body instanceof FormData ? body.get(key) : (body as Record<string, unknown>)[key];
      const on = (key: string) => String(field(key)) !== 'false';
      const id = db.nextId++;
      const department = {
        id,
        name: field('name'),
        short_name: field('short_name'),
        description: field('description'),
        tagline: field('tagline'),
        about: field('about'),
        offers_incidents: on('offers_incidents'),
        offers_services: on('offers_services'),
        image_url: field('image') ? `/api/v1/departments/${id}/image/?v=card.png` : null,
      };
      db.departments.push(department);
      // The backend gives the new department a category for each flow it is in.
      if (department.offers_incidents) {
        db.categories.push({ id: db.nextId++, name: department.name, description: '', department: id });
      }
      if (department.offers_services) {
        db.serviceCategories.push({ id: db.nextId++, name: department.name, description: '', department: id });
      }
      return { data: department };
    }

    let match = url.match(/^\/categories\/(\d+)\/subcategories\/$/);
    if (match) {
      const row = { id: db.nextId++, is_active: true, ...json, category: Number(match[1]) };
      db.subcategories.push(row);
      return { data: row };
    }

    match = url.match(/^\/service-categories\/(\d+)\/subcategories\/$/);
    if (match) {
      const row = { id: db.nextId++, name: json.name, service_category: Number(match[1]) };
      db.serviceSubcategories.push(row);
      return { data: row };
    }

    match = url.match(/^\/departments\/(\d+)\/services\/$/);
    if (match) {
      const row = { id: db.nextId++, is_active: true, ...json, department: Number(match[1]) };
      db.services.push(row);
      return { data: row };
    }

    if (url === '/incident-title-options/' || url === '/service-title-options/') {
      const incident = url.startsWith('/incident');
      const text = String(json.title).trim();
      if (/^others?$/i.test(text)) throw refuse({ title: ['Leave out "Other": the form always offers it.'] });
      const row = { id: db.nextId++, is_active: true, ...json, title: text };
      (incident ? db.incidentTitles : db.serviceTitles).push(row);
      return { data: row };
    }

    throw notFound(url);
  }) as never);

  vi.spyOn(apiClient, 'patch').mockImplementation((async (url: string, body: unknown) => {
    const json = body as Record<string, unknown>;
    const match = url.match(/^\/(incident-title-options|service-title-options|services|subcategories|departments)\/(\d+)\/$/);
    if (!match) throw notFound(url);
    const table = {
      'incident-title-options': db.incidentTitles,
      'service-title-options': db.serviceTitles,
      services: db.services,
      subcategories: db.subcategories,
      departments: db.departments,
    }[match[1] as 'services'];
    const index = table.findIndex((item) => String(item.id) === match[2]);
    if (index < 0) throw notFound(url);
    // A new object, as a real response would be.
    table[index] = { ...table[index], ...json };
    return { data: table[index] };
  }) as never);

  vi.spyOn(apiClient, 'delete').mockImplementation((async (url: string) => {
    const match = url.match(/^\/(incident-title-options|service-title-options)\/(\d+)\/$/);
    if (!match) throw notFound(url);
    const key = match[1] === 'incident-title-options' ? 'incidentTitles' : 'serviceTitles';
    db[key] = db[key].filter((row) => String(row.id) !== match[2]);
    return { data: undefined };
  }) as never);
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AdminCatalogue />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

async function openIct(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /^ICT/ }));
}

beforeEach(install);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Catalogue management — layout', () => {
  it('puts the instruction above the department cards, not below them', async () => {
    renderPage();
    const first = await screen.findByRole('button', { name: /^ICT/ });
    const instruction = screen.getByText(/choose a department to manage/i);

    // The instruction comes before the cards in the page, and stays after one is chosen.
    expect(
      instruction.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    await userEvent.setup().click(first);
    expect(screen.getByText(/choose a department to manage/i)).toBeInTheDocument();
  });

  it('keeps the Back button compact', async () => {
    renderPage();
    await screen.findByRole('button', { name: /^ICT/ });

    expect(screen.getByRole('button', { name: 'Back' })).toHaveClass('page-back');
  });
});

describe('Catalogue management — going back', () => {
  it('has a Back button below the header, not "Back to dashboard" inside it', async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/admin/catalogue']}>
          <Routes>
            <Route path="/admin/catalogue" element={<AdminCatalogue />} />
            <Route path="/admin" element={<p>Admin dashboard page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );
    await screen.findByRole('button', { name: /^ICT/ });

    const banner = container.querySelector('header') as HTMLElement;
    expect(within(banner).queryByRole('button', { name: /back/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Back to dashboard')).not.toBeInTheDocument();

    const back = screen.getByRole('button', { name: 'Back' });
    // It comes straight after the banner in the page.
    expect(banner.nextElementSibling).toBe(back);

    await user.click(back);
    expect(await screen.findByText('Admin dashboard page')).toBeInTheDocument();
  });
});

describe('Catalogue management — departments', () => {
  it('shows each department as a card, and its flows once one is chosen', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole('button', { name: /^ICT/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add department/i })).toBeInTheDocument();
    expect(screen.getByText(/choose a department to manage/i)).toBeInTheDocument();

    await openIct(user);

    expect(screen.getByRole('heading', { name: 'ICT' })).toBeInTheDocument();
    expect(await screen.findByText('Network Outage')).toBeInTheDocument();
  });

  it('shows an uploaded picture on the card, and the bundled one when there is none', async () => {
    db.departments.push({
      id: 2,
      name: 'Library',
      short_name: 'Lib',
      description: '',
      tagline: '',
      about: '',
      image_url: '/api/v1/departments/2/image/?v=card.png',
    });
    renderPage();

    const library = await screen.findByRole('button', { name: /^Library/ });
    expect(within(library).getByRole('presentation')).toHaveAttribute(
      'src',
      expect.stringContaining('/api/v1/departments/2/image/?v=card.png')
    );
    // ICT has no upload, so its own bundled artwork is used instead.
    const ict = screen.getByRole('button', { name: /^ICT/ });
    expect(within(ict).getByRole('presentation').getAttribute('src')).not.toContain(
      '/image/'
    );
  });

  it('adds a department with a picture and opens it, with its categories ready', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('button', { name: /^ICT/ });

    await user.click(screen.getByRole('button', { name: /add department/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/department name/i), 'Library');
    await user.type(within(dialog).getByLabelText(/short name/i), 'Lib');
    const picture = new File(['png'], 'library.png', { type: 'image/png' });
    await user.upload(within(dialog).getByLabelText(/card picture/i), picture);
    expect(await within(dialog).findByAltText('Department card picture')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /add department/i }));

    // The picture travels as a file in a multipart form.
    await waitFor(() => expect(db.posts.some((post) => post.url === '/departments/')).toBe(true));
    const form = db.posts.find((post) => post.url === '/departments/')!.body as FormData;
    expect(form.get('name')).toBe('Library');
    expect((form.get('image') as File).name).toBe('library.png');

    // The new card is chosen, and its incident category is already there.
    expect(await screen.findByRole('status')).toHaveTextContent(/library added/i);
    expect(await screen.findByRole('heading', { name: 'Library' })).toBeInTheDocument();
    expect(await screen.findByText(/no subcategories yet/i)).toBeInTheDocument();
  });

  it('refuses a picture that is not an image', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('button', { name: /^ICT/ });

    await user.click(screen.getByRole('button', { name: /add department/i }));
    const dialog = await screen.findByRole('dialog');
    const notes = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    // (The file box would filter this out on a real page; the check is a second
    // guard, so it is fed the file directly.)
    fireEvent.change(within(dialog).getByLabelText(/card picture/i), {
      target: { files: [notes] },
    });

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/jpg, png, webp or gif/i);
    expect(within(dialog).queryByAltText('Department card picture')).not.toBeInTheDocument();
  });
});

describe('Catalogue management — where a department appears', () => {
  async function openAddDialog(user: ReturnType<typeof userEvent.setup>) {
    await screen.findByRole('button', { name: /^ICT/ });
    await user.click(screen.getByRole('button', { name: /add department/i }));
    return screen.findByRole('dialog');
  }

  it('lays the dialog out like the review pop-up: lead, labelled rows, fixed buttons', async () => {
    const user = userEvent.setup();
    renderPage();
    const dialog = await openAddDialog(user);

    expect(dialog).toHaveClass('catalogue-sheet');
    // A lead line, then one labelled row per answer.
    expect(within(dialog).getByText(/gets its own card/i)).toBeInTheDocument();
    for (const label of ['Department name', 'Short name', 'Appears in', 'Card picture']) {
      expect(within(dialog).getByText(label)).toBeInTheDocument();
    }
    // Cancel on the left, the main action on the right.
    const buttons = within(dialog).getAllByRole('button').filter((b) => b.className.includes('catalogue-sheet__btn'));
    expect(buttons.map((b) => b.textContent)).toEqual(['Cancel', 'Add department']);
    expect(buttons[1]).toHaveClass('catalogue-sheet__btn--primary');
  });

  it('is wide and in two columns, so nothing needs scrolling', async () => {
    const user = userEvent.setup();
    renderPage();
    const dialog = await openAddDialog(user);

    expect(dialog).toHaveClass('catalogue-sheet--wide');
    const columns = dialog.querySelectorAll<HTMLElement>('.catalogue-form__col');
    expect(columns).toHaveLength(2);

    // The short fields on the left; the long text, the choices and the picture on the right.
    const [left, right] = Array.from(columns);
    for (const label of ['Department name', 'Short name', 'Home page tagline', 'Description']) {
      expect(within(left).getByText(label)).toBeInTheDocument();
    }
    for (const label of ['About this department', 'Appears in', 'Card picture']) {
      expect(within(right).getByText(label)).toBeInTheDocument();
    }
    // Every answer is still reachable by its label.
    expect(within(dialog).getByLabelText(/^department name/i)).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Incident reports')).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/card picture/i)).toBeInTheDocument();
  });

  it('keeps the same two columns when editing, with the picture options on the right', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /^ICT/ }));
    await user.click(await screen.findByRole('button', { name: /edit department/i }));
    const dialog = await screen.findByRole('dialog');

    expect(dialog).toHaveClass('catalogue-sheet--wide');
    expect(dialog.querySelectorAll('.catalogue-form__col')).toHaveLength(2);
    expect(within(dialog).getByRole('button', { name: /save changes/i })).toBeInTheDocument();
  });

  it('shows the same layout when editing a department', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /^ICT/ }));
    await user.click(await screen.findByRole('button', { name: /edit department/i }));
    const dialog = await screen.findByRole('dialog');

    expect(dialog).toHaveClass('catalogue-sheet');
    expect(within(dialog).getByText(/change this department/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /save changes/i })).toHaveClass('catalogue-sheet__btn--primary');
  });

  it('offers both flows, ticked, when adding a department', async () => {
    const user = userEvent.setup();
    renderPage();
    const dialog = await openAddDialog(user);

    expect(within(dialog).getByLabelText('Incident reports')).toBeChecked();
    expect(within(dialog).getByLabelText('Service requests')).toBeChecked();
    expect(within(dialog).getByText(/its faqs always show/i)).toBeInTheDocument();
  });

  it('adds a department kept only for its FAQs: no flows, no categories', async () => {
    const user = userEvent.setup();
    renderPage();
    const dialog = await openAddDialog(user);

    await user.type(within(dialog).getByLabelText(/department name/i), 'Staff Handbook');
    await user.type(within(dialog).getByLabelText(/short name/i), 'Handbook');
    await user.click(within(dialog).getByLabelText('Incident reports'));
    await user.click(within(dialog).getByLabelText('Service requests'));
    await user.click(within(dialog).getByRole('button', { name: /add department/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/added for its faqs only/i);
    const sent = db.posts.find((post) => post.url === '/departments/')!.body as Record<string, unknown>;
    expect(sent).toMatchObject({ offers_incidents: false, offers_services: false });
    expect(db.categories.some((row) => row.name === 'Staff Handbook')).toBe(false);
    expect(db.serviceCategories.some((row) => row.name === 'Staff Handbook')).toBe(false);

    // Its card says so, and neither flow is open for it.
    expect(screen.getByText('FAQs only')).toBeInTheDocument();
    expect(await screen.findByTestId('flow-off')).toHaveTextContent(/not offered in the incident flow/i);
    await user.click(screen.getByRole('tab', { name: /service request flow/i }));
    expect(await screen.findByTestId('flow-off')).toHaveTextContent(/not offered in the service request flow/i);
  });

  it('switches a flow on later from Edit department', async () => {
    db.departments.push({
      id: 7,
      name: 'Staff Handbook',
      short_name: 'Handbook',
      description: '',
      tagline: '',
      about: '',
      image_url: null,
      offers_incidents: false,
      offers_services: false,
    });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: /^Staff Handbook/ }));
    await user.click(await screen.findByRole('button', { name: /change where it appears/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Incident reports')).not.toBeChecked();
    await user.click(within(dialog).getByLabelText('Incident reports'));
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() => expect(db.departments.find((row) => row.id === 7)!.offers_incidents).toBe(true));
    expect(db.departments.find((row) => row.id === 7)!.offers_services).toBe(false);
    // The incident flow is now open for it.
    expect(await screen.findByRole('button', { name: /add a category/i })).toBeInTheDocument();
    expect(screen.queryByTestId('flow-off')).not.toBeInTheDocument();
  });
});

describe('Catalogue management — incident flow', () => {
  it('adds a subcategory, and only then offers its titles', async () => {
    const user = userEvent.setup();
    renderPage();
    await openIct(user);
    await screen.findByText('Network Outage');

    await user.click(screen.getByRole('button', { name: /^add subcategory$/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^name/i), 'Wi-Fi');
    // The time it should be sorted out in is required by the backend.
    await user.click(within(dialog).getByRole('button', { name: /^add$/i }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/enter the time/i);
    await user.type(within(dialog).getByLabelText(/sorted out within/i), '1 day');
    await user.click(within(dialog).getByRole('button', { name: /^add$/i }));

    // It now exists, with a Titles button; before this there was none for it.
    expect(await screen.findByText('Wi-Fi')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Manage titles for Wi-Fi' })).toBeInTheDocument();
    const body = db.posts.find((post) => post.url === '/categories/10/subcategories/')!.body as Record<string, unknown>;
    expect(body).toMatchObject({ name: 'Wi-Fi', priority: 'P3', sla: '1 day', category: 10 });
  });

  it('adds, renames, hides and deletes incident titles, never storing "Other"', async () => {
    const user = userEvent.setup();
    renderPage();
    await openIct(user);
    await screen.findByText('Network Outage');

    await user.click(screen.getByRole('button', { name: 'Manage titles for Network Outage' }));
    expect(await screen.findByText(/always offered after them/i)).toBeInTheDocument();
    expect(screen.getByText(/no titles yet/i)).toBeInTheDocument();

    const box = screen.getByLabelText('Add a title for Network Outage');
    await user.type(box, 'Whole campus has no internet');
    await user.click(screen.getByRole('button', { name: /^add title$/i }));
    expect(await screen.findByText('Whole campus has no internet')).toBeInTheDocument();
    expect(db.incidentTitles).toHaveLength(1);

    // "Other" is the form's job, so the backend refuses it and the admin is told.
    await user.type(screen.getByLabelText('Add a title for Network Outage'), 'Other');
    await user.click(screen.getByRole('button', { name: /^add title$/i }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(db.incidentTitles).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Edit title Whole campus has no internet' }));
    const edit = screen.getByLabelText('New text for title Whole campus has no internet');
    await user.clear(edit);
    await user.type(edit, 'Campus internet is down');
    await user.click(screen.getByRole('button', { name: /^save$/i }));
    expect(await screen.findByText('Campus internet is down')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hide title Campus internet is down' }));
    await waitFor(() => expect(db.incidentTitles[0].is_active).toBe(false));
    expect(await screen.findByText('Hidden')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete title Campus internet is down' }));
    await user.click(screen.getByRole('button', { name: 'Confirm delete title Campus internet is down' }));
    await waitFor(() => expect(db.incidentTitles).toHaveLength(0));
  });
});

describe('Catalogue management — service questions', () => {
  const SEEDED_FIELDS = [
    { key: 'device_needed', label: 'Device needed', type: 'select', required: true, options: ['Laptop', 'Desktop'] },
    { key: 'quantity', label: 'Quantity', type: 'number', required: true, min: 1 },
    { key: 'reason', label: 'Reason', type: 'textarea', required: false },
  ];

  function existingService(id: number, name: string, form_fields: unknown[]) {
    return {
      id,
      name,
      description: 'Something people ask for',
      category: 71,
      department: 1,
      service_subcategory: 501,
      approval_person: 'Head of ICT',
      fulfilment_target: '2 days',
      is_active: true,
      form_fields,
    };
  }

  async function openAddService(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: /^ICT/ }));
    await user.click(screen.getByRole('tab', { name: /service request flow/i }));
    await user.click(await screen.findByRole('button', { name: 'Add a service to Devices & Hardware' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^name/i), 'Order a book');
    await user.type(within(dialog).getByLabelText(/what is this service for/i), 'Ask the library to order a book.');
    await user.type(within(dialog).getByLabelText(/approval person/i), 'Librarian');
    await user.type(within(dialog).getByLabelText(/usually takes/i), '5 days');
    return dialog;
  }

  it('lays the add service dialog out wide, in two columns, with the questions below', async () => {
    const user = userEvent.setup();
    renderPage();
    const dialog = await openAddService(user);

    expect(dialog).toHaveClass('catalogue-sheet--wide');
    const columns = dialog.querySelectorAll<HTMLElement>('.catalogue-form__col');
    expect(columns).toHaveLength(2);
    const [left, right] = Array.from(columns);

    // What the service is, on the left; the rules for asking for it, on the right.
    for (const label of ['Name', 'What is this service for?', 'Requirements (optional)']) {
      expect(within(left).getByText(label)).toBeInTheDocument();
    }
    for (const label of [
      'Approval person',
      'Usually takes',
      'Advance notice (optional)',
      'Who can ask for it (optional)',
      'Requires a purchase',
    ]) {
      expect(within(right).getByText(label)).toBeInTheDocument();
    }
    // The questions get the full width under both columns, not inside either one.
    const questions = dialog.querySelector('.catalogue-questions') as HTMLElement;
    expect(questions).toBeInTheDocument();
    expect(left.contains(questions) || right.contains(questions)).toBe(false);
  });

  async function openEditService(user: ReturnType<typeof userEvent.setup>, name: string) {
    await user.click(await screen.findByRole('button', { name: /^ICT/ }));
    await user.click(screen.getByRole('tab', { name: /service request flow/i }));
    await user.click(await screen.findByRole('button', { name: `Edit service ${name}` }));
    return screen.findByRole('dialog');
  }

  const savedService = () =>
    db.posts.find((post) => post.url === '/departments/1/services/')!.body as Record<string, unknown>;
  const questionBoxes = (dialog: HTMLElement) =>
    (within(dialog).queryAllByLabelText(/^Question \d+$/) as HTMLInputElement[]).map((box) => box.value);

  it('saves the questions an admin writes along with a new service', async () => {
    const user = userEvent.setup();
    renderPage();
    const dialog = await openAddService(user);

    expect(within(dialog).getByText('No questions yet.')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /add a question/i }));
    await user.type(within(dialog).getByLabelText('Question 1'), 'Book title');
    await user.type(within(dialog).getByLabelText('Hint for question 1'), 'e.g. Sozaboy');

    await user.click(within(dialog).getByRole('button', { name: /add a question/i }));
    await user.type(within(dialog).getByLabelText('Question 2'), 'Format');
    await user.selectOptions(within(dialog).getByLabelText('Answer type for question 2'), 'dropdown');
    fireEvent.change(within(dialog).getByLabelText('Choices for question 2'), {
      target: { value: 'Hardcover\nPaperback' },
    });

    await user.click(within(dialog).getByRole('button', { name: /add a question/i }));
    await user.type(within(dialog).getByLabelText('Question 3'), 'Urgent');
    await user.selectOptions(within(dialog).getByLabelText('Answer type for question 3'), 'yesno');
    await user.click(within(dialog).getByLabelText('Question 3 is required'));

    await user.click(within(dialog).getByRole('button', { name: /^add$/i }));

    await waitFor(() => expect(db.posts.some((post) => post.url === '/departments/1/services/')).toBe(true));
    expect(savedService().form_fields).toEqual([
      { key: 'book_title', label: 'Book title', type: 'text', required: true, placeholder: 'e.g. Sozaboy' },
      { key: 'format', label: 'Format', type: 'select', required: true, options: ['Hardcover', 'Paperback'] },
      { key: 'urgent', label: 'Urgent', type: 'select', required: false, options: ['Yes', 'No'] },
    ]);
  });

  it('saves a service with no questions as an empty list', async () => {
    const user = userEvent.setup();
    renderPage();
    const dialog = await openAddService(user);

    await user.click(within(dialog).getByRole('button', { name: /^add$/i }));

    await waitFor(() => expect(db.posts.some((post) => post.url === '/departments/1/services/')).toBe(true));
    expect(savedService().form_fields).toEqual([]);
  });

  it('marks what is wrong and saves nothing until it is put right', async () => {
    const user = userEvent.setup();
    renderPage();
    const dialog = await openAddService(user);

    await user.click(within(dialog).getByRole('button', { name: /add a question/i }));
    await user.click(within(dialog).getByRole('button', { name: /add a question/i }));
    await user.type(within(dialog).getByLabelText('Question 2'), 'Format');
    await user.selectOptions(within(dialog).getByLabelText('Answer type for question 2'), 'dropdown');
    await user.click(within(dialog).getByRole('button', { name: /^add$/i }));

    const alerts = await within(dialog).findAllByRole('alert');
    const text = alerts.map((alert) => alert.textContent).join(' | ');
    expect(text).toMatch(/write the question/i);
    expect(text).toMatch(/at least two choices/i);
    expect(text).toMatch(/marked below/i);
    expect(db.posts.some((post) => post.url === '/departments/1/services/')).toBe(false);

    // Put it right and it saves.
    await user.type(within(dialog).getByLabelText('Question 1'), 'Book title');
    fireEvent.change(within(dialog).getByLabelText('Choices for question 2'), {
      target: { value: 'Hardcover\nPaperback' },
    });
    await user.click(within(dialog).getByRole('button', { name: /^add$/i }));
    await waitFor(() => expect(db.posts.some((post) => post.url === '/departments/1/services/')).toBe(true));
  });

  it('previews the questions the way people will see them', async () => {
    const user = userEvent.setup();
    renderPage();
    const dialog = await openAddService(user);

    await user.click(within(dialog).getByRole('button', { name: /add a question/i }));
    await user.type(within(dialog).getByLabelText('Question 1'), 'Book title');
    await user.type(within(dialog).getByLabelText('Hint for question 1'), 'e.g. Sozaboy');
    await user.click(within(dialog).getByRole('button', { name: /preview the form/i }));

    const preview = within(dialog).getByLabelText('Preview of the questions');
    expect(within(preview).getByLabelText(/book title/i)).toHaveAttribute('placeholder', 'e.g. Sozaboy');

    await user.click(within(dialog).getByRole('button', { name: /hide preview/i }));
    expect(within(dialog).queryByLabelText('Preview of the questions')).not.toBeInTheDocument();
  });

  it('moves a question up or down, and removes one', async () => {
    const user = userEvent.setup();
    renderPage();
    const dialog = await openAddService(user);

    for (const label of ['First', 'Second', 'Third']) {
      await user.click(within(dialog).getByRole('button', { name: /add a question/i }));
      const boxes = within(dialog).getAllByLabelText(/^Question \d+$/);
      await user.type(boxes[boxes.length - 1], label);
    }
    expect(questionBoxes(dialog)).toEqual(['First', 'Second', 'Third']);

    await user.click(within(dialog).getByRole('button', { name: 'Move question 3 up' }));
    expect(questionBoxes(dialog)).toEqual(['First', 'Third', 'Second']);

    await user.click(within(dialog).getByRole('button', { name: 'Move question 1 down' }));
    expect(questionBoxes(dialog)).toEqual(['Third', 'First', 'Second']);

    // The first cannot go higher and the last cannot go lower.
    expect(within(dialog).getByRole('button', { name: 'Move question 1 up' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Move question 3 down' })).toBeDisabled();

    await user.click(within(dialog).getByRole('button', { name: 'Remove question 2' }));
    expect(questionBoxes(dialog)).toEqual(['Third', 'Second']);
  });

  it('copies the questions of another service, once', async () => {
    db.services.push(existingService(900, 'Laptop request', SEEDED_FIELDS));
    const user = userEvent.setup();
    renderPage();
    const dialog = await openAddService(user);

    await user.selectOptions(within(dialog).getByLabelText('Copy questions from another service'), '900');
    await user.click(within(dialog).getByRole('button', { name: /^copy$/i }));
    expect(questionBoxes(dialog)).toEqual(['Device needed', 'Quantity', 'Reason']);

    // Copying the same service again adds nothing new.
    await user.selectOptions(within(dialog).getByLabelText('Copy questions from another service'), '900');
    await user.click(within(dialog).getByRole('button', { name: /^copy$/i }));
    expect(questionBoxes(dialog)).toEqual(['Device needed', 'Quantity', 'Reason']);

    await user.click(within(dialog).getByRole('button', { name: /^add$/i }));
    await waitFor(() => expect(db.posts.some((post) => post.url === '/departments/1/services/')).toBe(true));
    expect(savedService().form_fields).toEqual(SEEDED_FIELDS);
  });

  it('offers no copy list when no other service has questions', async () => {
    db.services.push(existingService(900, 'Plain request', []));
    const user = userEvent.setup();
    renderPage();
    const dialog = await openAddService(user);

    expect(within(dialog).queryByLabelText('Copy questions from another service')).not.toBeInTheDocument();
  });

  it('shows the saved questions of a service when it is edited', async () => {
    db.services.push(existingService(900, 'Laptop request', SEEDED_FIELDS));
    const user = userEvent.setup();
    renderPage();
    const dialog = await openEditService(user, 'Laptop request');

    expect(questionBoxes(dialog)).toEqual(['Device needed', 'Quantity', 'Reason']);
    expect(within(dialog).getByLabelText('Answer type for question 1')).toHaveValue('dropdown');
    expect(within(dialog).getByLabelText('Choices for question 1')).toHaveValue('Laptop\nDesktop');
    expect(within(dialog).getByLabelText('Question 3 is required')).not.toBeChecked();
    // A service cannot copy from itself.
    expect(within(dialog).queryByLabelText('Copy questions from another service')).not.toBeInTheDocument();
  });

  it('saves a reworded question under its old name and leaves the others as they were', async () => {
    db.services.push(existingService(900, 'Laptop request', SEEDED_FIELDS));
    const user = userEvent.setup();
    renderPage();
    const dialog = await openEditService(user, 'Laptop request');

    const second = within(dialog).getByLabelText('Question 2');
    await user.clear(second);
    await user.type(second, 'How many do you need?');
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() =>
      expect(vi.mocked(apiClient.patch).mock.calls.some(([url]) => url === '/services/900/')).toBe(true)
    );
    const patch = vi.mocked(apiClient.patch).mock.calls.find(([url]) => url === '/services/900/')!;
    expect((patch[1] as Record<string, unknown>).form_fields).toEqual([
      SEEDED_FIELDS[0],
      // Same key, so earlier answers still belong to it; the minimum is kept.
      { key: 'quantity', label: 'How many do you need?', type: 'number', required: true, min: 1 },
      SEEDED_FIELDS[2],
    ]);
  });

  it('saves a service opened and saved again without any change', async () => {
    db.services.push(existingService(900, 'Laptop request', SEEDED_FIELDS));
    const user = userEvent.setup();
    renderPage();
    const dialog = await openEditService(user, 'Laptop request');

    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() =>
      expect(vi.mocked(apiClient.patch).mock.calls.some(([url]) => url === '/services/900/')).toBe(true)
    );
    const patch = vi.mocked(apiClient.patch).mock.calls.find(([url]) => url === '/services/900/')!;
    expect((patch[1] as Record<string, unknown>).form_fields).toEqual(SEEDED_FIELDS);
  });
});

describe('Catalogue management — service flow', () => {
  async function openServiceFlow(user: ReturnType<typeof userEvent.setup>) {
    await openIct(user);
    await user.click(screen.getByRole('tab', { name: /service request flow/i }));
    await screen.findByText('Devices & Hardware');
  }

  it('adds a service subcategory', async () => {
    const user = userEvent.setup();
    renderPage();
    await openServiceFlow(user);

    await user.click(screen.getByRole('button', { name: /^add subcategory$/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^name/i), 'Printers');
    await user.click(within(dialog).getByRole('button', { name: /^add$/i }));

    expect(await screen.findByText('Printers')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add a service to Printers' })).toBeInTheDocument();
    expect(db.posts.some((post) => post.url === '/service-categories/71/subcategories/')).toBe(true);
  });

  it('adds a service under a subcategory and then its titles', async () => {
    const user = userEvent.setup();
    renderPage();
    await openServiceFlow(user);

    // An empty subcategory has no services, so no titles to manage yet.
    expect(screen.getByText(/will not see this subcategory until it has one/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /manage titles for/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add a service to Devices & Hardware' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^name/i), 'Install a printer');
    await user.click(within(dialog).getByRole('button', { name: /^add$/i }));
    // The backend needs a description, an approver and a timescale.
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/describe what this service is for/i);
    await user.type(within(dialog).getByLabelText(/what is this service for/i), 'Set up or move a printer.');
    await user.type(within(dialog).getByLabelText(/approval person/i), 'Head of ICT');
    await user.type(within(dialog).getByLabelText(/usually takes/i), '2 days');
    await user.click(within(dialog).getByRole('button', { name: /^add$/i }));

    expect(await screen.findByText('Install a printer')).toBeInTheDocument();
    const sent = db.posts.find((post) => post.url === '/departments/1/services/')!.body as Record<string, unknown>;
    expect(sent).toMatchObject({
      name: 'Install a printer',
      department: 1,
      category: 71,
      service_subcategory: 501,
      approval_person: 'Head of ICT',
    });

    // Now it exists, so its titles can be added.
    await user.click(screen.getByRole('button', { name: 'Manage titles for Install a printer' }));
    await user.type(screen.getByLabelText('Add a title for Install a printer'), 'Printer is jammed');
    await user.click(screen.getByRole('button', { name: /^add title$/i }));
    expect(await screen.findByText('Printer is jammed')).toBeInTheDocument();
    expect(db.serviceTitles).toMatchObject([{ title: 'Printer is jammed' }]);
  });

  it('hides a service from the request form and shows it again', async () => {
    db.services.push({
      id: 900,
      name: 'Toner refill',
      description: 'Refill toner',
      category: 71,
      department: 1,
      service_subcategory: 501,
      approval_person: 'x',
      fulfilment_target: '1 day',
      is_active: true,
    });
    const user = userEvent.setup();
    renderPage();
    await openServiceFlow(user);

    await user.click(await screen.findByRole('button', { name: 'Hide service Toner refill' }));
    await waitFor(() => expect(db.services[0].is_active).toBe(false));
    expect(await screen.findByText('Hidden')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Show service Toner refill' }));
    await waitFor(() => expect(db.services[0].is_active).toBe(true));
  });
});
