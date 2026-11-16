import { describe, expect, it } from 'vitest';
import { serviceItem } from './queueFixtures';
import { toSupervisorRequest } from './supervisorRequests';

describe('toSupervisorRequest', () => {
  it('keeps the service, who asked and where', () => {
    const request = toSupervisorRequest(serviceItem());

    expect(request.id).toBe('REQ-1');
    expect(request.service).toBe('Bus booking');
    expect(request.reportedBy).toBe('Esther W.');
    expect(request.campus).toBe('Kibuli');
  });

  it('shows the display state as the status', () => {
    const request = toSupervisorRequest(
      serviceItem({ state: 'IN_PROGRESS', state_label: 'In Progress' })
    );

    expect(request.status).toBe('In Progress');
  });

  it('has an empty assignee name until somebody holds it', () => {
    expect(toSupervisorRequest(serviceItem()).assigneeName).toBe('');
    expect(
      toSupervisorRequest(
        serviceItem({ assigned_to_id: 7, assigned_to_name: 'Ann Officer' })
      ).assigneeName
    ).toBe('Ann Officer');
  });
});