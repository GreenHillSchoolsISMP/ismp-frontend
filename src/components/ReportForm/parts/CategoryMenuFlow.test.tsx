import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DepartmentDto } from '../../../api/types';
import { installApiMock } from '../../../test/apiMock';
import { CategoryMenu } from './CategoryMenu';

const row = (id: number, name: string, flags: Partial<DepartmentDto> = {}): DepartmentDto => ({
  id,
  name,
  description: '',
  short_name: name,
  tagline: '',
  about: '',
  ...flags,
});

const DEPARTMENTS = [
  row(1, 'ICT'),
  row(2, 'Print Shop', { offers_incidents: false, offers_services: true }),
  row(3, 'Gatehouse', { offers_incidents: true, offers_services: false }),
  row(4, 'Handbook', { offers_incidents: false, offers_services: false }),
];

async function listFor(flow?: 'incident' | 'service') {
  installApiMock({ departments: DEPARTMENTS });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CategoryMenu
        chipClassName="chip"
        labelClassName="label"
        valueClassName="value"
        current={null}
        flow={flow}
        onPick={vi.fn()}
      />
    </QueryClientProvider>
  );
  await user.click(await screen.findByRole('button'));
  const list = await screen.findByRole('listbox');
  await within(list).findAllByRole('option');
  return within(list)
    .getAllByRole('option')
    .map((option) => option.textContent ?? '');
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('CategoryMenu — only the departments in the flow', () => {
  it('lists the departments of the incident flow', async () => {
    const shown = await listFor('incident');

    expect(shown.some((text) => text.includes('ICT'))).toBe(true);
    expect(shown.some((text) => text.includes('Gatehouse'))).toBe(true);
    expect(shown.some((text) => text.includes('Print Shop'))).toBe(false);
    expect(shown.some((text) => text.includes('Handbook'))).toBe(false);
  });

  it('lists the departments of the service flow', async () => {
    const shown = await listFor('service');

    expect(shown.some((text) => text.includes('ICT'))).toBe(true);
    expect(shown.some((text) => text.includes('Print Shop'))).toBe(true);
    expect(shown.some((text) => text.includes('Gatehouse'))).toBe(false);
    expect(shown.some((text) => text.includes('Handbook'))).toBe(false);
  });

  it('lists every department when no flow is given', async () => {
    const shown = await listFor();

    expect(shown).toHaveLength(4);
  });
});
