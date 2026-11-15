import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Admindashboard } from './Admindashboard';
import { apiClient } from '../../api/client';

const emptyPage = { count: 0, next: null, previous: null, results: [] };

const sla = (overrides = {}) => ({
  met: 47,
  breached: 3,
  pending: 5,
  not_measured: 2,
  compliance_rate: 94,
  ...overrides,
});

function mockGet(report: (config: { params?: Record<string, string> }) => Promise<unknown>) {
  vi.spyOn(apiClient, 'get').mockImplementation((async (
    url: string,
    config: { params?: Record<string, string> } = {}
  ) => {
    if (url === '/reports/executive/') return report(config);
    return { data: emptyPage };
  }) as never);
}

const card = (title: string) => screen.getByText(title).closest('.admin-metric-card');

const renderDashboard = () =>
  render(
    <MemoryRouter>
      <Admindashboard />
    </MemoryRouter>
  );

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Admindashboard SLA metrics and export', () => {
  it('shows the compliance rate and the breach count from the report', async () => {
    mockGet(async () => ({ data: { totals: { sla: sla() } } }));
    renderDashboard();

    await waitFor(() =>
      expect(card('Incident SLA Compliance (30 days)')).toHaveTextContent('94%')
    );
    expect(card('SLA Breaches (30 days)')).toHaveTextContent('3');
    expect(apiClient.get).toHaveBeenCalledWith(
      '/reports/executive/',
      expect.objectContaining({
        params: { from: expect.any(String), to: expect.any(String) },
      })
    );
  });

  it('shows a dash for compliance when no ticket has been measured', async () => {
    mockGet(async () => ({
      data: { totals: { sla: sla({ met: 0, breached: 0, compliance_rate: null }) } },
    }));
    renderDashboard();

    await waitFor(() =>
      expect(card('SLA Breaches (30 days)')).toHaveTextContent('0')
    );
    expect(card('Incident SLA Compliance (30 days)')).toHaveTextContent('—');
  });

  it('shows dashes instead of invented numbers when the report cannot load', async () => {
    mockGet(() => Promise.reject(new Error('boom')));
    renderDashboard();

    await waitFor(() =>
      expect(card('Incident SLA Compliance (30 days)')).toHaveTextContent('—')
    );
    expect(card('SLA Breaches (30 days)')).toHaveTextContent('—');
  });

  it('downloads the report as a CSV file', async () => {
    mockGet(async (config) =>
      config.params?.export === 'csv'
        ? { data: new Blob(['Campus,Incidents']) }
        : { data: { totals: { sla: sla() } } }
    );
    const createUrl = vi.fn(() => 'blob:report');
    Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: vi.fn() });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    renderDashboard();

    fireEvent.click(screen.getByRole('button', { name: 'Export Report' }));

    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(createUrl).toHaveBeenCalled();
    expect(apiClient.get).toHaveBeenCalledWith(
      '/reports/executive/',
      expect.objectContaining({
        params: { from: expect.any(String), to: expect.any(String), export: 'csv' },
        responseType: 'blob',
      })
    );
  });

  it('says so when the export fails', async () => {
    mockGet(async (config) => {
      if (config.params?.export === 'csv') throw new Error('boom');
      return { data: { totals: { sla: sla() } } };
    });
    renderDashboard();

    fireEvent.click(screen.getByRole('button', { name: 'Export Report' }));

    expect(await screen.findByText(/Export failed/)).toBeInTheDocument();
  });
});