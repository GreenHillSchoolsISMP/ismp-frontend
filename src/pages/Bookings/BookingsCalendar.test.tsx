import { cleanup, configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import type { Booking, CalendarDto, SchedulingRule, VenueToday } from '../../api/bookings';
import { UserContext, type UserContextValue } from '../../context/UserContext';
import { installApiMock } from '../../test/apiMock';
import BookingsCalendar from './BookingsCalendar';
import { HOUR_FROM, ROW_PX, bookingsOnDay, buildCalendarCsv, piecesForDay, startOfWeek } from './calendarMath';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 20_000 });

/** A moment on a day of this week, at a given hour, in local time. */
const WEEK = startOfWeek(new Date());
const on = (dayOffset: number, hour: number, minute = 0) => {
  const date = new Date(WEEK);
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

const booking = (id: number, title: string, extra: Partial<Booking> = {}): Booking => ({
  id,
  resource_id: 7,
  resource: 'Assembly hall',
  code: 'AST-007',
  campus_id: 1,
  campus: 'Kibuli',
  department_id: 1,
  department: 'Facilities Management',
  title,
  notes: '',
  starts_at: on(0, 8),
  ends_at: on(0, 9),
  buffer_before_minutes: 30,
  buffer_after_minutes: 30,
  status: 'RESERVED',
  source: 'direct',
  ticket_number: '',
  booked_by: 'Olive Officer',
  reserved_at: on(0, 1),
  over_capacity: false,
  override_reason: '',
  ...extra,
});

const venue = (id: number, name: string, extra: Partial<VenueToday> = {}): VenueToday => ({
  id,
  code: `AST-00${id}`,
  name,
  campus_id: 1,
  campus: 'Kibuli',
  department_id: 1,
  department: 'Facilities Management',
  booked_now: false,
  today: [],
  buffer_before_minutes: 30,
  buffer_after_minutes: 30,
  ...extra,
});

const STAFF = booking(1, 'Staff briefing', { starts_at: on(0, 8), ends_at: on(0, 9) });
const PARENTS = booking(2, "Parents' meeting", { starts_at: on(1, 14), ends_at: on(1, 16), source: 'request', ticket_number: 'REQ-1' });

const rule = (extra: Partial<SchedulingRule> = {}): SchedulingRule => ({
  department_id: 1,
  department: 'Facilities Management',
  buffer_before_minutes: 30,
  buffer_after_minutes: 30,
  is_default: true,
  can_edit: true,
  ...extra,
});

let current: CalendarDto;
let rules: SchedulingRule[];
let failCalendar = false;

function install() {
  installApiMock();
  const base = vi.mocked(apiClient.get).getMockImplementation()!;
  vi.mocked(apiClient.get).mockImplementation((async (url: string, config?: unknown) => {
    if (url === '/bookings/calendar/') {
      if (failCalendar) {
        throw Object.assign(new Error('boom'), { isAxiosError: true, response: { status: 500, data: { detail: 'boom' } } });
      }
      return { data: JSON.parse(JSON.stringify(current)) };
    }
    if (url === '/scheduling-rules/') return { data: { default_minutes: 30, results: JSON.parse(JSON.stringify(rules)) } };
    return base(url, config as never);
  }) as never);
}

function renderPage(role = 'Campus Action Officer') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <UserContext.Provider value={{ profile: { role } } as unknown as UserContextValue}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/bookings']}>
          <Routes>
            <Route path="/bookings" element={<BookingsCalendar />} />
            <Route path="/officer/tickets/:id" element={<p>A ticket page</p>} />
            <Route path="/officer" element={<p>Queue page</p>} />
            <Route path="/dashboard" element={<p>Department dashboard page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </UserContext.Provider>
  );
}

const calendarCalls = () =>
  vi
    .mocked(apiClient.get)
    .mock.calls.filter(([url]) => url === '/bookings/calendar/')
    .map(([, config]) => (config as { params?: Record<string, string> }).params ?? {});

beforeEach(() => {
  failCalendar = false;
  current = {
    from: on(0, 0),
    to: on(7, 0),
    scope: { role: 'Campus Action Officer', can_book: true, can_override: false },
    venues: [venue(7, 'Assembly hall'), venue(8, 'Conference Room 1', { today: [{ id: 5, title: 'Dept. meeting', starts_at: on(0, 10), ends_at: on(0, 12) }], booked_now: false })],
    bookings: [STAFF, PARENTS],
    recent: [PARENTS, STAFF],
  };
  rules = [rule()];
  install();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Bookings & calendar — the week', () => {
  it('draws each booking in its day, with its venue and time', async () => {
    renderPage();

    const staff = await screen.findByTestId('booking-1');
    expect(staff).toHaveTextContent('Staff briefing');
    expect(staff).toHaveTextContent('Assembly hall');
    expect(screen.getByTestId('booking-2')).toHaveTextContent("Parents' meeting");
    expect(within(screen.getByTestId(`day-${new Date(on(0, 0)).getDate()}`)).getByTestId('booking-1')).toBeInTheDocument();
  });

  it('shades the setup time before and after a booking', async () => {
    renderPage();
    await screen.findByTestId('booking-1');

    expect(screen.getByTestId('buffer-1-before')).toBeInTheDocument();
    expect(screen.getByTestId('buffer-1-after')).toBeInTheDocument();
  });

  it('names the week and the campuses', async () => {
    renderPage();
    await screen.findByTestId('booking-1');

    expect(screen.getByTestId('week-title')).toHaveTextContent(/^Week of /);
    expect(screen.getByText(/Kibuli campuses · Week view/)).toBeInTheDocument();
  });

  it('shows Monday to Friday, and the weekend only when something is booked on it', async () => {
    renderPage();
    await screen.findByTestId('booking-1');
    expect(screen.queryByText(/^SAT/)).not.toBeInTheDocument();
    cleanup();

    current = { ...current, bookings: [booking(9, 'Saturday fair', { starts_at: on(5, 9), ends_at: on(5, 12) })] };
    renderPage();
    await screen.findByTestId('booking-9');
    expect(screen.getByText(/^SAT/)).toBeInTheDocument();
  });

  it('moves a week at a time and asks the server for that week', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByTestId('booking-1');
    const first = calendarCalls().at(-1)!;

    await user.click(screen.getByRole('button', { name: 'Next week' }));
    await waitFor(() => expect(calendarCalls().at(-1)!.from).not.toBe(first.from));
    const next = calendarCalls().at(-1)!;
    expect(new Date(next.from).getTime() - new Date(first.from).getTime()).toBe(7 * 24 * 3600 * 1000 + (new Date(first.from).getTimezoneOffset() - new Date(next.from).getTimezoneOffset()) * 60000);

    await user.click(screen.getByRole('button', { name: 'Today' }));
    await waitFor(() => expect(calendarCalls().at(-1)!.from).toBe(first.from));
  });

  it('can be narrowed to one campus', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByTestId('booking-1');

    const select = screen.getByLabelText('Campus') as HTMLSelectElement;
    await waitFor(() => expect(select.options.length).toBeGreaterThan(1));
    await user.selectOptions(select, select.options[1].value);

    await waitFor(() => expect(calendarCalls().at(-1)).toMatchObject({ campus: select.options[1].value }));
  });

  it('says so when it cannot load, and tries again', async () => {
    failCalendar = true;
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn.t load the calendar/i);

    failCalendar = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('booking-1')).toBeInTheDocument();
  });

  it('takes a person back to where they came from', async () => {
    const user = userEvent.setup();
    renderPage('Department Head');
    await screen.findByTestId('booking-1');

    await user.click(screen.getByRole('button', { name: /^back$/i }));

    expect(await screen.findByText('Department dashboard page')).toBeInTheDocument();
  });
});

describe('Bookings & calendar — the panels', () => {
  it('says which venues are free today and when the others are booked', async () => {
    renderPage();
    await screen.findByTestId('booking-1');

    expect(within(screen.getByTestId('venue-7')).getByText('Available')).toBeInTheDocument();
    expect(within(screen.getByTestId('venue-8')).getByText(/^Booked .*–/)).toBeInTheDocument();
  });

  it('lists the recent bookings as confirmed', async () => {
    renderPage();
    await screen.findByTestId('booking-1');

    const recent = within(screen.getByRole('region', { name: 'Recent booking records' }));
    expect(recent.getByText("Parents' meeting")).toBeInTheDocument();
    expect(recent.getAllByText('Confirmed')).toHaveLength(2);
  });

  it('shows the booking controls', async () => {
    renderPage();
    await screen.findByTestId('booking-1');

    expect(await screen.findByTestId('rule-summary')).toHaveTextContent('30 minutes before / 30 after');
    expect(screen.getByText('Officer approval for shared venues')).toBeInTheDocument();
    expect(screen.getByText('Block overlapping confirmed bookings')).toBeInTheDocument();
  });

  it('says so when no venue is bookable yet', async () => {
    current = { ...current, venues: [], bookings: [], recent: [], scope: { ...current.scope, can_book: false } };
    renderPage();

    expect(await screen.findByText('No bookable venues are registered yet.')).toBeInTheDocument();
    expect(screen.getByText('Nothing has been booked yet.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /create booking/i })).not.toBeInTheDocument();
  });
});

describe('Bookings & calendar — one booking', () => {
  it('opens its details with the setup time and who made it', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByTestId('booking-1'));
    const dialog = await screen.findByRole('dialog', { name: 'Staff briefing' });

    expect(within(dialog).getByText('Assembly hall · Kibuli')).toBeInTheDocument();
    expect(within(dialog).getByText('30 min before, 30 min after')).toBeInTheDocument();
    expect(within(dialog).getByText('Olive Officer')).toBeInTheDocument();
    expect(within(dialog).getByText('Made on the calendar')).toBeInTheDocument();
  });

  it('links a booking from a request to it, and says to decline the request to cancel it', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByTestId('booking-2'));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByRole('link', { name: 'REQ-1' })).toHaveAttribute('href', '/officer/tickets/REQ-1');
    expect(within(dialog).getByText(/decline the request it came from/i)).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /cancel this booking/i })).not.toBeInTheDocument();
  });

  it('cancels a booking made on the calendar', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: STAFF } as never);
    renderPage();
    await user.click(await screen.findByTestId('booking-1'));
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: /cancel this booking/i }));
    await user.type(within(dialog).getByLabelText(/why/i), 'Meeting moved');
    await user.click(within(dialog).getByTestId('confirm-cancel'));

    await waitFor(() => expect(post).toHaveBeenCalledWith('/bookings/1/cancel/', { reason: 'Meeting moved' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Staff briefing was cancelled.');
  });

  it('shows the reason the server gives when it cannot be cancelled', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'post').mockRejectedValue(
      Object.assign(new Error('no'), {
        isAxiosError: true,
        response: { status: 403, data: { detail: 'Only whoever made the booking, or a supervisor, can cancel it.' } },
      })
    );
    renderPage();
    await user.click(await screen.findByTestId('booking-1'));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /cancel this booking/i }));

    await user.click(within(dialog).getByTestId('confirm-cancel'));

    expect(await within(dialog).findByText(/only whoever made the booking/i)).toBeInTheDocument();
  });

  it('marks a booking made over a clash and says why', async () => {
    const user = userEvent.setup();
    current = { ...current, bookings: [booking(3, 'Graduation', { over_capacity: true, override_reason: 'The Chief Guest is coming.' })] };
    renderPage();
    await user.click(await screen.findByTestId('booking-3'));

    expect(await screen.findByText('The Chief Guest is coming.')).toBeInTheDocument();
  });
});

describe('Bookings & calendar — creating a booking', () => {
  const fill = async (user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) => {
    await user.selectOptions(within(dialog).getByLabelText('Venue'), '7');
    await user.type(within(dialog).getByLabelText('What it is for'), 'Club showcase');
  };

  it('asks for the venue and what it is for', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /create booking/i }));
    const dialog = await screen.findByRole('dialog', { name: 'Create booking' });

    await user.click(within(dialog).getByRole('button', { name: /^create booking$/i }));
    expect(await within(dialog).findByText('Choose the venue.')).toBeInTheDocument();

    await user.selectOptions(within(dialog).getByLabelText('Venue'), '7');
    await user.click(within(dialog).getByRole('button', { name: /^create booking$/i }));
    expect(await within(dialog).findByText('Say what the booking is for.')).toBeInTheDocument();
  });

  it('sends the booking and says it was made', async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: booking(9, 'Club showcase') } as never);
    renderPage();
    await user.click(await screen.findByRole('button', { name: /create booking/i }));
    const dialog = await screen.findByRole('dialog');
    await fill(user, dialog);

    await user.click(within(dialog).getByRole('button', { name: /^create booking$/i }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/bookings/');
    expect(post.mock.calls[0][1]).toMatchObject({ resource: 7, title: 'Club showcase' });
    const sent = post.mock.calls[0][1] as { starts_at: string; ends_at: string };
    expect(new Date(sent.ends_at).getTime()).toBeGreaterThan(new Date(sent.starts_at).getTime());
    expect(await screen.findByRole('status')).toHaveTextContent('Club showcase was booked in Assembly hall.');
  });

  const clash = (canOverride: boolean) =>
    Object.assign(new Error('clash'), {
      isAxiosError: true,
      response: {
        status: 409,
        data: {
          detail: 'Assembly hall is already booked at those times.',
          can_override: canOverride,
          clashes: [{ ticket_number: '', title: 'Staff briefing', starts_at: on(0, 8), ends_at: on(0, 9) }],
        },
      },
    });

  it('refuses a clash, says who holds the time, and offers no way round for an officer', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'post').mockRejectedValue(clash(false));
    renderPage();
    await user.click(await screen.findByRole('button', { name: /create booking/i }));
    const dialog = await screen.findByRole('dialog');
    await fill(user, dialog);

    await user.click(within(dialog).getByRole('button', { name: /^create booking$/i }));

    const box = await within(dialog).findByTestId('booking-clash');
    expect(box).toHaveTextContent('Assembly hall is already booked at those times.');
    expect(box).toHaveTextContent('Staff briefing');
    expect(within(dialog).getByText(/only a department head or administrator can book over a clash/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /^create booking$/i })).toBeDisabled();
  });

  it('lets a department head book over the clash with a reason', async () => {
    const user = userEvent.setup();
    const post = vi
      .spyOn(apiClient, 'post')
      .mockRejectedValueOnce(clash(true))
      .mockResolvedValueOnce({ data: booking(9, 'Club showcase', { over_capacity: true }) } as never);
    renderPage('Department Head');
    await user.click(await screen.findByRole('button', { name: /create booking/i }));
    const dialog = await screen.findByRole('dialog');
    await fill(user, dialog);
    await user.click(within(dialog).getByRole('button', { name: /^create booking$/i }));
    await within(dialog).findByTestId('booking-clash');

    await user.click(within(dialog).getByRole('button', { name: /book over the clash/i }));
    expect(await within(dialog).findByText('Say why this booking must go ahead over the clash.')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('Why it must go ahead'), 'The Chief Guest is coming.');
    await user.click(within(dialog).getByRole('button', { name: /book over the clash/i }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1]).toMatchObject({ override_reason: 'The Chief Guest is coming.' });
  });

  it('forgets a clash when the time or the venue changes', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'post').mockRejectedValue(clash(false));
    renderPage();
    await user.click(await screen.findByRole('button', { name: /create booking/i }));
    const dialog = await screen.findByRole('dialog');
    await fill(user, dialog);
    await user.click(within(dialog).getByRole('button', { name: /^create booking$/i }));
    await within(dialog).findByTestId('booking-clash');

    await user.selectOptions(within(dialog).getByLabelText('Venue'), '8');

    expect(within(dialog).queryByTestId('booking-clash')).not.toBeInTheDocument();
  });
});

describe('Bookings & calendar — the setup time rules', () => {
  it('shows each department and lets a head save a change', async () => {
    const user = userEvent.setup();
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: rule({ buffer_before_minutes: 10, is_default: false }) } as never);
    renderPage('Department Head');
    await user.click(await screen.findByRole('button', { name: /manage scheduling rules/i }));
    const dialog = await screen.findByRole('dialog', { name: 'Scheduling rules' });

    const before = within(dialog).getByLabelText('Facilities Management: minutes before');
    await user.clear(before);
    await user.type(before, '10');
    await user.click(within(dialog).getByRole('button', { name: 'Save Facilities Management' }));

    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith('/scheduling-rules/1/', { buffer_before_minutes: 10, buffer_after_minutes: 30 })
    );
    expect(await within(dialog).findByRole('status')).toHaveTextContent('Facilities Management saved.');
  });

  it('refuses minutes outside 0 to 240', async () => {
    const user = userEvent.setup();
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: rule() } as never);
    renderPage('Department Head');
    await user.click(await screen.findByRole('button', { name: /manage scheduling rules/i }));
    const dialog = await screen.findByRole('dialog');

    await user.clear(within(dialog).getByLabelText('Facilities Management: minutes after'));
    await user.type(within(dialog).getByLabelText('Facilities Management: minutes after'), '500');
    await user.click(within(dialog).getByRole('button', { name: 'Save Facilities Management' }));

    expect(await within(dialog).findByText(/0 to 240/)).toBeInTheDocument();
    expect(patch).not.toHaveBeenCalled();
  });

  it('shows the rules read-only to someone who may not change them', async () => {
    const user = userEvent.setup();
    rules = [rule({ can_edit: false })];
    renderPage();
    await user.click(await screen.findByRole('button', { name: /manage scheduling rules/i }));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByLabelText('Facilities Management: minutes before')).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: /^Save/ })).not.toBeInTheDocument();
    expect(within(dialog).getByText(/only a department head or administrator/i)).toBeInTheDocument();
  });

  it('says the buffers are set for each department when there are several', async () => {
    rules = [rule(), rule({ department_id: 2, department: 'ICT' })];
    renderPage('Administrator');

    await screen.findByTestId('rule-summary');
    await waitFor(() => expect(screen.getByTestId('rule-summary')).toHaveTextContent('Set for each department'));
  });
});

describe('Bookings & calendar — exporting', () => {
  it('saves the bookings as a CSV file', async () => {
    const user = userEvent.setup();
    let blob: Blob | undefined;
    Object.assign(URL, { createObjectURL: vi.fn((made: Blob) => ((blob = made), 'blob:cal')), revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    renderPage();
    await screen.findByTestId('booking-1');

    await user.click(screen.getByRole('button', { name: /export calendar/i }));

    expect(click).toHaveBeenCalledTimes(1);
    const lines = (await blob!.text()).split('\r\n');
    expect(lines[0]).toContain('Venue');
    expect(lines).toHaveLength(3);
    expect(lines[1].startsWith('Assembly hall,Kibuli,Staff briefing')).toBe(true);
  });
});

describe('Calendar maths', () => {
  const day = new Date(on(0, 0));

  it('places a booking by the hour and sizes it by its length', () => {
    const [piece] = piecesForDay([STAFF], day).filter((item) => item.kind === 'booking');

    expect(piece.top).toBe((8 - HOUR_FROM) * ROW_PX);
    expect(piece.height).toBe(ROW_PX);
    expect(piece.left).toBe(0);
    expect(piece.width).toBe(100);
  });

  it('draws the setup time as strips before and after', () => {
    const strips = piecesForDay([STAFF], day).filter((item) => item.kind !== 'booking');

    expect(strips.map((item) => item.kind).sort()).toEqual(['after', 'before']);
    expect(strips.every((item) => item.height === ROW_PX / 2)).toBe(true);
  });

  it('puts two bookings at the same time side by side', () => {
    const other = booking(5, 'Other', { resource_id: 8, starts_at: on(0, 8, 30), ends_at: on(0, 10) });
    const cores = piecesForDay([STAFF, other], day).filter((item) => item.kind === 'booking');

    expect(cores.map((item) => [item.left, item.width])).toEqual([[0, 50], [50, 50]]);
  });

  it('leaves bookings at different times at full width', () => {
    const later = booking(5, 'Later', { starts_at: on(0, 13), ends_at: on(0, 14) });
    const cores = piecesForDay([STAFF, later], day).filter((item) => item.kind === 'booking');

    expect(cores.every((item) => item.width === 100)).toBe(true);
  });

  it('finds the bookings that touch a day, including one that runs on from the day before', () => {
    const overnight = booking(6, 'Camp', { starts_at: on(0, 20), ends_at: on(1, 9) });

    expect(bookingsOnDay([STAFF, PARENTS, overnight], new Date(on(1, 0))).map((b) => b.id)).toEqual([2, 6]);
    expect(bookingsOnDay([STAFF], new Date(on(2, 0)))).toEqual([]);
  });

  it('writes one line for each booking, safe to open in a spreadsheet', () => {
    const csv = buildCalendarCsv([booking(1, '=HYPERLINK("x")')]);

    expect(csv.split('\r\n')).toHaveLength(2);
    expect(csv).toContain("'=HYPERLINK");
  });
});
