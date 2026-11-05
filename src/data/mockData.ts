import type { Incident, RecentTicket, Technician } from '../types';
import { FALLBACK_CAMPUSES } from './fallback';

const [KIBULI, INTERNATIONAL, BUWAATE] = FALLBACK_CAMPUSES.map((campus) => campus.name);

export const TECHNICIANS: Technician[] = [
  { id: 't1', name: 'Daniel O.' },
  { id: 't2', name: 'Grace K.' },
  { id: 't3', name: 'Sharon M.' },
  { id: 't4', name: 'Peter N.' },
];

/** Campus an incident belongs to when it does not record one. */
export const DEFAULT_CAMPUS = KIBULI;

export const TRANSFER_DEPARTMENTS = [
  'Administration',
  'Facilities Management',
  'HR',
  'ICT',
  'Marketing',
  'Pastoral',
  'Security',
  'Student Affairs',
  'Transport',
];

export const INITIAL_INCIDENTS: Incident[] = [
  {
    id: 'INC-20261104-0017',
    title: 'Projector not powering on in Lecture Hall B',
    description: 'Lecture Hall B projector will not power on.',
    department: 'ICT',
    priority: 'Critical',
    sla: 'At Risk',
    opened: '2h ago',
    resolutionTarget: 'Within 4 hours',
    assigneeId: 't1',
  },
  {
    id: 'INC-20261104-0012',
    title: 'Campus internet down during national/e-exams',
    description: 'Campus internet is unavailable during national examinations.',
    department: 'ICT',
    priority: 'High',
    sla: 'Breached',
    opened: '5h ago',
    resolutionTarget: 'Within 8 hours',
    assigneeId: 't2',
    escalated: true,
  },
  {
    id: 'INC-20261103-0010',
    title: 'Staff room Wi-Fi down ',
    description: 'Staff room Wi-Fi is unavailable.',
    department: 'ICT',
    priority: 'High',
    sla: 'On Track',
    opened: '1d ago',
    resolutionTarget: 'Within 8 hours',
    assigneeId: 't3',
  },
  {
    id: 'INC-20261101-0003',
    title: 'Teacher\'s classroom projector bulb blown',
    description: 'The projector bulb in a classroom needs replacement.',
    department: 'ICT',
    priority: 'Medium',
    sla: 'Needs Review',
    opened: '3d ago',
    resolutionTarget: 'Within 24 hours',
  },
  {
    id: 'INC-20261104-0013',
    title: 'whole computer lab offline',
    description: 'All computers in the lab are offline.',
    department: 'ICT',
    priority: 'Critical',
    sla: 'At Risk',
    opened: '4h ago',
    resolutionTarget: 'Within 4 hours',
    assigneeId: 't2',
  },
];

export const RECENT_TICKETS: RecentTicket[] = [
  {
    id: 'INC-20261104-0019',
    title: 'Library Wi-Fi dropping in the east wing',
    description: 'Wi-Fi in the library east wing disconnects repeatedly, interrupting students who are using online learning resources.',
    department: 'ICT',
    priority: 'Low',
    status: 'In Progress',
    campus: KIBULI,
    reportedOn: '1h ago',
    reportedBy: 'Esther W.',
  },
  {
    id: 'INC-20261104-0014',
    title: ' teacher PC offline during scheduled classes',
    description: 'The teacher computer is offline during scheduled classes and cannot connect to the school network.',
    department: 'ICT',
    priority: 'High',
    status: 'Pending',
    campus: KIBULI,
    reportedOn: '3h ago',
    reportedBy: 'Mr. Kariuki',
  },
  {
    id: 'INC-20261104-0011',
    title: ' general software inquiry',
    description: 'A staff member needs assistance with a general software issue. Please contact the reporter to confirm the application and symptoms.',
    department: 'ICT',
    priority: 'Low',
    status: 'In Progress',
    campus: INTERNATIONAL,
    reportedOn: '6h ago',
    reportedBy: 'Guard Post 2',
  },
  {
    id: 'INC-20261103-0006',
    title: 'core school management server failure',
    description: 'The core school management server is unavailable, preventing staff from accessing school management services.',
    department: 'ICT',
    priority: 'Low',
    status: 'Resolved',
    campus: KIBULI,
    reportedOn: '1d ago',
    reportedBy: 'Chaplain Joel',
  },
  {
    id: 'INC-20261102-0005',
    title: 'campus power failure',
    description: `A power failure has been reported on the ${BUWAATE} campus and may be affecting campus ICT equipment and services.`,
    department: 'ICT',
    priority: 'Critical',
    status: 'Resolved',
    campus: BUWAATE,
    reportedOn: '2d ago',
    reportedBy: 'Ruth A.',
  },
];

/**
 * The signed-in Campus Action Officer until the profile carries these. Maps to
 * a technician so the supervisor screens show the same name.
 */
export const CURRENT_OFFICER = {
  ...TECHNICIANS[0],
  campus: DEFAULT_CAMPUS,
  department: 'ICT',
};

/** Tickets routed to campus departments; each officer sees their own slice. */
export const CAMPUS_QUEUE_TICKETS: RecentTicket[] = [
  // Tickets already under way belong to someone; the rest await acceptance.
  ...RECENT_TICKETS.map((ticket) =>
    ticket.id === 'INC-20261104-0019'
      ? { ...ticket, assigneeId: TECHNICIANS[1].id }
      : ticket.id === 'INC-20261103-0006'
        ? { ...ticket, assigneeId: TECHNICIANS[0].id }
        : ticket
  ),
  {
    id: 'INC-20261104-0021',
    title: 'Printer in the staff room shows paper jam',
    description: 'The staff room printer reports a paper jam but nothing is stuck in the tray.',
    department: 'ICT',
    priority: 'Medium',
    status: 'Pending',
    campus: DEFAULT_CAMPUS,
    reportedOn: '40m ago',
    reportedBy: 'Ms. Namatovu',
    assigneeId: TECHNICIANS[0].id,
  },
  {
    id: 'INC-20261104-0018',
    title: 'New teacher needs a school email account',
    description: 'A newly hired teacher starts Monday and needs an email account and timetable system login.',
    department: 'ICT',
    priority: 'Medium',
    status: 'Pending',
    campus: DEFAULT_CAMPUS,
    reportedOn: '2h ago',
    reportedBy: 'HR Office',
  },
  {
    id: 'INC-20261104-0015',
    title: 'Boundary gate camera offline',
    description: 'The camera covering the boundary gate has no feed.',
    department: 'Security',
    priority: 'High',
    status: 'Pending',
    campus: DEFAULT_CAMPUS,
    reportedOn: '3h ago',
    reportedBy: 'Guard Post 1',
  },
];
