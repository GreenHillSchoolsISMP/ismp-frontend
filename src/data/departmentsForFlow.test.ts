import { Shield } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { departmentsForFlow, type Department } from './departments';

function department(name: string, flags: Partial<Department> = {}): Department {
  return {
    id: name,
    name,
    description: '',
    shortName: name,
    image: '',
    tagline: '',
    about: '',
    faqs: [],
    icon: Shield,
    allowAnonymous: false,
    ...flags,
  };
}

const ALL = [
  department('Both'),
  department('Incidents only', { offersIncidents: true, offersServices: false }),
  department('Services only', { offersIncidents: false, offersServices: true }),
  department('FAQs only', { offersIncidents: false, offersServices: false }),
  department('Unset', { offersIncidents: undefined, offersServices: undefined }),
];

const names = (list: Department[]) => list.map((item) => item.name);

describe('departmentsForFlow', () => {
  it('offers the incident flow only the departments switched on for it', () => {
    expect(names(departmentsForFlow(ALL, 'incident'))).toEqual([
      'Both',
      'Incidents only',
      'Unset',
    ]);
  });

  it('offers the service flow only the departments switched on for it', () => {
    expect(names(departmentsForFlow(ALL, 'service'))).toEqual([
      'Both',
      'Services only',
      'Unset',
    ]);
  });

  it('treats a department with no setting as in both flows', () => {
    const unset = department('Old');
    expect(departmentsForFlow([unset], 'incident')).toHaveLength(1);
    expect(departmentsForFlow([unset], 'service')).toHaveLength(1);
  });

  it('never offers a department kept only for its FAQs', () => {
    const faqsOnly = [department('FAQs only', { offersIncidents: false, offersServices: false })];
    expect(departmentsForFlow(faqsOnly, 'incident')).toEqual([]);
    expect(departmentsForFlow(faqsOnly, 'service')).toEqual([]);
  });
});
