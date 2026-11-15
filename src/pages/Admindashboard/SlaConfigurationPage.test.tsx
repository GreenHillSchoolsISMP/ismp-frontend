import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { SlaConfigurationPage } from './SlaConfigurationPage';
import { apiClient } from '../../api/client';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const config = {
  time_zone: 'Africa/Kampala',
  default_targets: [
    { priority: 'P1', label: 'Critical', target_minutes: 120 },
    { priority: 'P2', label: 'High', target_minutes: 240 },
    { priority: 'P3', label: 'Medium', target_minutes: 480 },
    { priority: 'P4', label: 'Low', target_minutes: 1440 },
  ],
  working_hours: DAY_NAMES.map((label, weekday) => {
    const working = weekday < 5;
    return {
      weekday,
      label,
      is_working_day: working,
      start: working ? '08:00' : null,
      end: working ? '17:00' : null,
      breaks: working ? [{ label: 'Lunch', start: '13:00', end: '14:00' }] : [],
    };
  }),
  holidays: [{ id: 1, date: '2026-12-25', name: 'Christmas Day' }],
};

function mockApi() {
  vi.spyOn(apiClient, 'get').mockResolvedValue({ data: config } as never);
  const put = vi.spyOn(apiClient, 'put').mockResolvedValue({ data: [] } as never);
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue({
    data: { id: 2, date: '2026-10-09', name: 'Independence Day' },
  } as never);
  const remove = vi.spyOn(apiClient, 'delete').mockResolvedValue({} as never);
  return { put, post, remove };
}

const renderPage = () =>
  render(
    <MemoryRouter>
      <SlaConfigurationPage />
    </MemoryRouter>
  );

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('SlaConfigurationPage', () => {
  it('shows the configuration the server holds', async () => {
    mockApi();
    renderPage();

    expect(await screen.findByRole('checkbox', { name: 'Monday' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Saturday' })).not.toBeChecked();
    expect(screen.getByLabelText('Monday start time')).toHaveValue('08:00');
    expect(screen.getByLabelText('Friday end time')).toHaveValue('17:00');
    expect(screen.getByLabelText(/^P1 · Critical/)).toHaveValue(2);
    expect(screen.getByLabelText(/^P3 · Medium/)).toHaveValue(8);
    expect(screen.getAllByText('Lunch 13:00–14:00')).toHaveLength(5);
    expect(screen.getByText('Christmas Day — 2026-12-25')).toBeInTheDocument();
    expect(screen.getByText(/Africa\/Kampala.*UTC\+03:00/)).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith('/sla-config/', expect.anything());
  });

  it('saves the targets in minutes and sends the existing breaks back', async () => {
    const { put } = mockApi();
    renderPage();

    fireEvent.change(await screen.findByLabelText(/^P1 · Critical/), {
      target: { value: '1.5' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));

    expect(await screen.findByRole('status')).toHaveTextContent('SLA settings saved.');
    expect(put).toHaveBeenNthCalledWith(1, '/sla-config/default-targets/', [
      { priority: 'P1', target_minutes: 90 },
      { priority: 'P2', target_minutes: 240 },
      { priority: 'P3', target_minutes: 480 },
      { priority: 'P4', target_minutes: 1440 },
    ]);
    const days = put.mock.calls[1][1] as unknown[];
    expect(put.mock.calls[1][0]).toBe('/sla-config/working-hours/');
    expect(days).toHaveLength(7);
    expect(days[0]).toEqual({
      weekday: 0,
      is_working_day: true,
      start: '08:00',
      end: '17:00',
      breaks: [{ label: 'Lunch', start: '13:00', end: '14:00' }],
    });
    expect(days[5]).toEqual({
      weekday: 5,
      is_working_day: false,
      start: null,
      end: null,
      breaks: [],
    });
  });

  it('lets a day off be opened with its own hours', async () => {
    const { put } = mockApi();
    renderPage();

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Saturday' }));
    fireEvent.change(screen.getByLabelText('Saturday start time'), {
      target: { value: '09:00' },
    });
    fireEvent.change(screen.getByLabelText('Saturday end time'), {
      target: { value: '12:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));

    await screen.findByRole('status');
    const days = put.mock.calls[1][1] as unknown[];
    expect(days[5]).toEqual({
      weekday: 5,
      is_working_day: true,
      start: '09:00',
      end: '12:00',
      breaks: [],
    });
  });

  it('refuses to save while a target is empty', async () => {
    const { put } = mockApi();
    renderPage();

    fireEvent.change(await screen.findByLabelText(/^P2 · High/), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a response time for P2.');
    expect(put).not.toHaveBeenCalled();
  });

  it('adds a holiday on the server and lists it', async () => {
    const { post } = mockApi();
    renderPage();

    fireEvent.change(await screen.findByLabelText('Holiday name'), {
      target: { value: 'Independence Day' },
    });
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-10-09' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add holiday' }));

    expect(await screen.findByText('Independence Day — 2026-10-09')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/sla-config/holidays/', {
      date: '2026-10-09',
      name: 'Independence Day',
    });
  });

  it('removes a holiday on the server', async () => {
    const { remove } = mockApi();
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Remove Christmas Day' }));

    await waitFor(() =>
      expect(screen.queryByText('Christmas Day — 2026-12-25')).not.toBeInTheDocument()
    );
    expect(remove).toHaveBeenCalledWith('/sla-config/holidays/1/');
  });

  it('offers a retry when the settings cannot be loaded', async () => {
    mockApi();
    vi.spyOn(apiClient, 'get')
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValue({ data: config } as never);
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('checkbox', { name: 'Monday' })).toBeChecked();
  });
});