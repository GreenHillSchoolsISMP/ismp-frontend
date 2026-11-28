import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AdminFaqManagement } from './AdminFaqManagement';
import { apiClient } from '../../api/client';

// The department list is catalogue data; stub the hook so the page can render
// without a QueryClientProvider.
vi.mock('../../hooks/useCatalogue', () => {
  const departments = [{ id: 3, name: 'IT Department' }];
  return { useDepartments: () => ({ departments }) };
});

const FAQ = {
  id: 21,
  department: 3,
  department_name: 'IT Department',
  question: 'How do I track a ticket?',
  answer: 'Use the ticket number on the tracking page.',
  position: 0,
  is_active: true,
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderPage() {
  return render(
    <MemoryRouter>
      <AdminFaqManagement />
    </MemoryRouter>
  );
}

describe('AdminFaqManagement — going back', () => {
  it('has a compact Back button below the banner, not "Back to dashboard" inside it', () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: [] } as never);
    const { container } = renderPage();

    const banner = container.querySelector('header') as HTMLElement;
    expect(within(banner).queryByRole('button', { name: /back/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Back to dashboard')).not.toBeInTheDocument();

    const back = screen.getByRole('button', { name: 'Back' });
    expect(banner.nextElementSibling).toBe(back);
    // It sizes itself to its words, so the page's column layout cannot stretch it.
    expect(back).toHaveClass('page-back');
  });
});

describe('AdminFaqManagement', () => {
  it('asks for a department first, then a question and an answer', async () => {
    const get = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValue({ data: [FAQ] } as never);

    renderPage();

    expect(screen.getByLabelText('Department')).toBeInTheDocument();
    expect(screen.queryByLabelText('Question')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Answer')).not.toBeInTheDocument();
    expect(
      screen.getByText('Select a department to see its FAQs.')
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Department'), {
      target: { value: '3' },
    });

    expect(await screen.findByLabelText('Question')).toBeInTheDocument();
    expect(screen.getByLabelText('Answer')).toBeInTheDocument();
    await screen.findByRole('button', { name: 'Edit How do I track a ticket?' });
    expect(get).toHaveBeenCalledWith(
      '/faq-admin/',
      expect.objectContaining({ params: { department: 3 } })
    );
  });

  it('hides FAQs that were deleted (inactive)', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: [FAQ, { ...FAQ, id: 22, question: 'Old question', is_active: false }],
    } as never);

    renderPage();
    fireEvent.change(screen.getByLabelText('Department'), {
      target: { value: '3' },
    });

    await screen.findByRole('button', { name: 'Edit How do I track a ticket?' });
    expect(screen.queryByText('Old question')).not.toBeInTheDocument();
  });

  it('adds, edits and deletes a department FAQ through the admin endpoints', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: [FAQ] } as never);
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { ...FAQ, id: 23, question: 'How can I get support?' },
    } as never);
    const patch = vi
      .spyOn(apiClient, 'patch')
      .mockResolvedValue({ data: FAQ } as never);
    const remove = vi.spyOn(apiClient, 'delete').mockResolvedValue({} as never);

    renderPage();
    fireEvent.change(screen.getByLabelText('Department'), {
      target: { value: '3' },
    });
    await screen.findByRole('button', { name: 'Edit How do I track a ticket?' });

    fireEvent.change(screen.getByLabelText('Question'), {
      target: { value: 'How can I get support?' },
    });
    fireEvent.change(screen.getByLabelText('Answer'), {
      target: { value: 'Contact the support team.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save FAQ' }));
    expect(await screen.findByText('FAQ added.')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/faq-admin/', {
      department: 3,
      question: 'How can I get support?',
      answer: 'Contact the support team.',
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Edit How do I track a ticket?' })
    );
    const editDialog = await screen.findByRole('dialog', { name: 'Edit FAQ' });
    fireEvent.change(within(editDialog).getByLabelText('Answer'), {
      target: { value: 'Enter the ticket number on the tracking page.' },
    });
    fireEvent.click(
      within(editDialog).getByRole('button', { name: 'Save changes' })
    );
    expect(await screen.findByText('FAQ updated.')).toBeInTheDocument();
    expect(patch).toHaveBeenCalledWith('/faq-admin/21/', {
      question: 'How do I track a ticket?',
      answer: 'Enter the ticket number on the tracking page.',
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Delete How do I track a ticket?' })
    );
    const deleteDialog = await screen.findByRole('dialog', { name: 'Delete FAQ' });
    fireEvent.click(
      within(deleteDialog).getByRole('button', { name: 'Delete FAQ' })
    );
    expect(await screen.findByText('FAQ deleted.')).toBeInTheDocument();
    expect(remove).toHaveBeenCalledWith('/faq-admin/21/');
  });
});