import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Admindashboard } from './Admindashboard';
import { apiClient } from '../../api/client';

const emptyPage = { count: 0, next: null, previous: null, results: [] };

function mockGet(feedback: () => Promise<unknown>) {
  vi.spyOn(apiClient, 'get').mockImplementation((async (url: string) => {
    if (url === '/reports/feedback/') return feedback();
    return { data: emptyPage };
  }) as never);
}

const card = () =>
  screen
    .getByText('Customer satisfaction (30 days)')
    .closest('.admin-metric-card');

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

describe('Admindashboard customer satisfaction', () => {
  it('shows the average rating, how many ratings and how many were low', async () => {
    mockGet(async () => ({
      data: {
        count: 12,
        average: 4.25,
        distribution: { '1': 1, '2': 1, '3': 0, '4': 4, '5': 6 },
        by_department: [],
        needs_attention: [],
      },
    }));
    renderDashboard();

    await waitFor(() => expect(card()).toHaveTextContent('4.3 / 5'));
    expect(card()).toHaveTextContent('12 ratings · 2 low');
    expect(apiClient.get).toHaveBeenCalledWith(
      '/reports/feedback/',
      expect.objectContaining({
        params: { from: expect.any(String), to: expect.any(String) },
      })
    );
  });

  it('says there are no ratings yet', async () => {
    mockGet(async () => ({
      data: { count: 0, average: null, distribution: {}, by_department: [], needs_attention: [] },
    }));
    renderDashboard();

    await waitFor(() => expect(card()).toHaveTextContent('No ratings yet'));
  });

  it('shows a dash when the ratings cannot load', async () => {
    mockGet(() => Promise.reject(new Error('boom')));
    renderDashboard();

    await waitFor(() => expect(card()).toHaveTextContent('—'));
    expect(card()).not.toHaveTextContent('/ 5');
  });
});
