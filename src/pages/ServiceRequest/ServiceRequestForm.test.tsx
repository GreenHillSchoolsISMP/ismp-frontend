import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { ServiceRequestForm } from './ServiceRequestForm';
import { AppProviders } from '../../context/AppProviders';
import { DEPARTMENTS } from '../../data/departments';

// Mock apiClient to prevent real network calls during tests
vi.mock('../../api/client', async () => {
  const actual = await vi.importActual('../../api/client');
  return {
    ...actual,
    submitServiceRequest: vi.fn().mockResolvedValue({
      ticketNumber: 'SRV-TEST123456',
      status: 'OPEN',
      category: 'ICT / Technology',
    }),
  };
});

describe('ServiceRequestForm', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  const renderComponent = (props = {}) => {
    const ictDepartment = DEPARTMENTS.find((d) => d.id === 'ict');
    return render(
      <MemoryRouter>
        <AppProviders>
          <ServiceRequestForm department={ictDepartment} {...props} />
        </AppProviders>
      </MemoryRouter>
    );
  };

  it('renders the selected service and its requirements checklist and SLA', () => {
    renderComponent();

    // SLA turnaround display (top badge and urgency cards)
    expect(screen.getAllByText(/SLA:/i).length).toBeGreaterThan(0);

    // Requirements header
    expect(
      screen.getByText(/Prerequisites & Requirements Checklist:/i)
    ).toBeInTheDocument();

    // Check that service dropdown is populated with ICT services
    const serviceSelect = screen.getByLabelText(/Specific Service Type/i);
    expect(serviceSelect).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Borrow a device/i })).toBeInTheDocument();
  });

  it('shows required field validation errors when submitting without filling required inputs', async () => {
    const user = userEvent.setup();
    renderComponent();

    const reviewButton = screen.getByRole('button', { name: /Review Request/i });
    await user.click(reviewButton);

    // Validation error messages
    expect(screen.getByText(/Request title is required/i)).toBeInTheDocument();
    expect(screen.getByText(/Detailed description is required/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Business justification is required/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Please specify room number, hall, or precise location/i)
    ).toBeInTheDocument();
  });

  it('allows filling inputs and transitions to the Review screen displaying all entered details', async () => {
    const user = userEvent.setup();
    renderComponent();

    // Fill Title
    const titleInput = screen.getByLabelText(/Request Title/i);
    await user.type(titleInput, '2x Laptops for Cambridge Science Lab');

    // Fill Description
    const descInput = screen.getByLabelText(/Detailed Description/i);
    await user.type(
      descInput,
      'Need 2 working Windows laptops with simulation software installed.'
    );

    // Pick Urgency
    const urgentCard = screen.getByText(/^Urgent$/i).closest('.urgency-card')!;
    await user.click(urgentCard);

    // Fill Justification
    const justificationInput = screen.getByLabelText(/Business Justification/i);
    await user.type(
      justificationInput,
      'Required for scheduled Cambridge practical mock exam.'
    );

    // Fill Quantity
    const qtyInput = screen.getByLabelText(/Number of devices required|Quantity/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '2');

    // Fill Room Location
    const locationInput = screen.getByLabelText(/Room Number/i);
    await user.type(locationInput, 'Science Block Room 204');

    // Fill optional specifications
    const specsInput = screen.getByLabelText(/Preferred device type|Specifications/i);
    await user.type(specsInput, 'Windows 11 with HDMI cables');

    // Proceed to Review Screen
    const reviewButton = screen.getByRole('button', { name: /Review Request/i });
    await user.click(reviewButton);

    // Verify Review Screen elements
    expect(screen.getByText(/Confirm Your Service Request/i)).toBeInTheDocument();
    expect(
      screen.getByText('2x Laptops for Cambridge Science Lab')
    ).toBeInTheDocument();
    expect(screen.getByText('Science Block Room 204')).toBeInTheDocument();
    expect(screen.getByText(/High Priority/i)).toBeInTheDocument();
    expect(
      screen.getByText('Required for scheduled Cambridge practical mock exam.')
    ).toBeInTheDocument();
    expect(screen.getByText(/units/i)).toBeInTheDocument();
    expect(screen.getByText('Windows 11 with HDMI cables')).toBeInTheDocument();
  });

  it('allows returning from Review screen to edit inputs without losing data', async () => {
    const user = userEvent.setup();
    renderComponent();

    // Fill minimum required data
    await user.type(screen.getByLabelText(/Request Title/i), 'New ID Badge Request');
    await user.type(
      screen.getByLabelText(/Detailed Description/i),
      'Replacement staff ID badge with Science Block door access.'
    );
    await user.type(
      screen.getByLabelText(/Business Justification/i),
      'Daily door entry access required for teaching classes.'
    );
    await user.type(screen.getByLabelText(/Room Number/i), 'Staff Room 102');

    // Click Review
    await user.click(screen.getByRole('button', { name: /Review Request/i }));
    expect(screen.getByText(/Confirm Your Service Request/i)).toBeInTheDocument();

    // Click "Edit Details"
    const editButton = screen.getByRole('button', { name: /Edit Details/i });
    await user.click(editButton);

    // Should be back on the fill screen with preserved values
    expect(screen.getByDisplayValue('New ID Badge Request')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Staff Room 102')).toBeInTheDocument();
  });

  it('submits request and displays the submission feedback screen with ticket number and SLA', async () => {
    const user = userEvent.setup();
    renderComponent();

    // Fill valid data
    await user.type(
      screen.getByLabelText(/Request Title/i),
      'Projector setup for assembly'
    );
    await user.type(
      screen.getByLabelText(/Detailed Description/i),
      'A/V projector and audio speakers for morning gathering.'
    );
    await user.type(
      screen.getByLabelText(/Business Justification/i),
      'Whole school morning briefing attended by all teachers.'
    );
    await user.type(screen.getByLabelText(/Room Number/i), 'Assembly Hall');

    // Proceed to Review
    await user.click(screen.getByRole('button', { name: /Review Request/i }));

    // Confirm & Submit
    const confirmButton = screen.getByRole('button', {
      name: /Confirm & Submit Request/i,
    });
    await user.click(confirmButton);

    // Expect Feedback Screen
    await waitFor(() => {
      expect(
        screen.getByText(/Service Request Submitted!/i)
      ).toBeInTheDocument();
    });

    expect(screen.getByText(/Reference Ticket Number/i)).toBeInTheDocument();
    expect(screen.getByText(/What happens next\?/i)).toBeInTheDocument();
  });
});
