import type { ServiceRequirementDetail } from './types';

export const SERVICE_REQUIREMENTS: Record<string, ServiceRequirementDetail> = {
  // ICT Services
  'device-loan': {
    id: 'device-loan',
    serviceName: 'Borrow a Device',
    turnaroundTime: '24 hours',
    noticeRequired: 'At least 24 hours in advance',
    approvalsNeeded: 'Department Head or Subject Lead approval for multi-day loan',
    prerequisites: [
      'Borrower must hold an active GreenHill staff or student ID',
      'Device must be returned to ICT Helpdesk before 4:30 PM on due date',
      'Loss or accidental damage must be reported immediately',
      'Specify adapter / charger / peripheral needs in technical specifications'
    ],
    documentNotice: 'Supporting recommendation letter required if taking device outside campus grounds.',
    quantityLabel: 'Number of devices required',
    specsLabel: 'Preferred device type (Laptop, Projector, iPad, HDMI Adapter, Power Cord)',
    accessLabel: 'Student or Teacher software profile needed',
    suggestedPlaceholderTitle: 'e.g. 2x Laptops needed for Grade 5 Science exhibition',
    suggestedPlaceholderDesc: 'State the purpose of the lesson/event, intended software requirements, and handover time.',
    suggestedJustificationExample: 'Required for interactive group coding lab as part of Cambridge curriculum delivery.'
  },
  'account-setup': {
    id: 'account-setup',
    serviceName: 'New Account Setup',
    turnaroundTime: '1 working day',
    noticeRequired: '48 hours before official start date',
    approvalsNeeded: 'HR clearance & Line Manager endorsement',
    prerequisites: [
      'Official staff appointment letter or student enrollment record verified',
      'Target username and official GreenHill email format requested',
      'Assigned role permissions aligned with school data protection policy'
    ],
    documentNotice: 'Attach HR authorization memo or student admission slip.',
    quantityLabel: 'Number of accounts to create',
    specsLabel: 'System services required (Google Workspace, School Information System, LMS)',
    accessLabel: 'Department permission group & mailbox distribution lists',
    suggestedPlaceholderTitle: 'e.g. Staff Google Workspace and SIS account for new Chemistry teacher',
    suggestedPlaceholderDesc: 'Provide full legal name, department, role, expected start date, and mentor email.',
    suggestedJustificationExample: 'Essential onboarding requirement to allow lesson planning and grades submission.'
  },
  'software-install': {
    id: 'software-install',
    serviceName: 'Software Installation',
    turnaroundTime: '1–2 working days',
    noticeRequired: '3 working days before lesson deployment',
    approvalsNeeded: 'ICT Curriculum Lead license verification',
    prerequisites: [
      'Software must be legally licensed or school-approved open source',
      'Target workstations or computer labs must be listed with asset numbers',
      'Compatibility test performed on current OS'
    ],
    documentNotice: 'Attach software license key, vendor invoice, or proof of purchase if commercial.',
    quantityLabel: 'Number of machines / lab workstations',
    specsLabel: 'Software package name, exact version, OS (Windows 11 / macOS / iPadOS)',
    accessLabel: 'Local administrator rights or student user profile permissions',
    suggestedPlaceholderTitle: 'e.g. Install Python IDLE 3.12 and VS Code on Lab 2 computers',
    suggestedPlaceholderDesc: 'Specify lab room number, list of machine IDs, and any specific plugins needed.',
    suggestedJustificationExample: 'Required for Term 2 Computer Science practical exams.'
  },
  'av-support': {
    id: 'av-support',
    serviceName: 'A/V Support for an Event',
    turnaroundTime: '2 working days',
    noticeRequired: 'Minimum 5 working days before event',
    approvalsNeeded: 'Campus Events Coordinator booking clearance',
    prerequisites: [
      'Event hall / venue reservation confirmed on campus calendar',
      'Rehearsal / audio check schedule submitted at least 24 hours prior',
      'Designated student/staff speaker technician liaison named'
    ],
    documentNotice: 'Upload event program schedule, run-sheet, or slide presentation.',
    quantityLabel: 'Number of wireless microphones / display screens',
    specsLabel: 'Audio, PA system, projector, stage lighting, or livestreaming requirements',
    accessLabel: 'Stage sound booth & backstage network access',
    suggestedPlaceholderTitle: 'e.g. Full Audio/Visual setup for Annual Speech Day in Main Auditorium',
    suggestedPlaceholderDesc: 'Detail event date, schedule, sound check time, number of speakers, and livestream needs.',
    suggestedJustificationExample: 'Critical whole-school ceremony with parents, governors, and guests attending.'
  },
  'data-export': {
    id: 'data-export',
    serviceName: 'Data Export / Report',
    turnaroundTime: '3 working days',
    noticeRequired: '48 hours advance notice',
    approvalsNeeded: 'Academic Director / Data Protection Officer clearance',
    prerequisites: [
      'Export adheres strictly to student data privacy guidelines',
      'Purpose of export clearly recorded for compliance auditing',
      'Data will be encrypted and shared only via secure school storage'
    ],
    documentNotice: 'Attach formal data request approval memo from School Leadership.',
    quantityLabel: 'Number of classes / cohorts included',
    specsLabel: 'Desired format (Excel, CSV, PDF, Google Sheets)',
    accessLabel: 'Data fields required (Attendance, Term Grades, Demographics)',
    suggestedPlaceholderTitle: 'e.g. Term 1 Attendance and Merit summaries for Year 9 cohort',
    suggestedPlaceholderDesc: 'List date range, filter criteria, and intended analytical recipient.',
    suggestedJustificationExample: 'Mandatory data input for upcoming Board of Governors academic review.'
  },

  // Security Services
  'new-badge': {
    id: 'new-badge',
    serviceName: 'New ID Badge',
    turnaroundTime: '1 working day',
    noticeRequired: '24 hours in advance',
    approvalsNeeded: 'Security Supervisor / HR verification',
    prerequisites: [
      'Clear passport-style photo submitted',
      'Cardholder must surrender expired/damaged badge or file lost badge declaration'
    ],
    documentNotice: 'Upload digital ID photo (plain white background, JPEG/PNG).',
    quantityLabel: 'Number of badges needed',
    specsLabel: 'Badge type (Staff, Contractor, Parent pickup, Sixth-form student)',
    accessLabel: 'Gate turnstile & building electronic door access levels',
    suggestedPlaceholderTitle: 'e.g. Replacement staff ID badge with Science Block door access',
    suggestedPlaceholderDesc: 'Include staff ID number, reason for re-issue, and access zones needed.',
    suggestedJustificationExample: 'Required for campus security compliance and daily door entry access.'
  },
  'event-security': {
    id: 'event-security',
    serviceName: 'Security Cover for an Event',
    turnaroundTime: '3 working days',
    noticeRequired: '1 week advance notice',
    approvalsNeeded: 'Head of Security & Operations Manager',
    prerequisites: [
      'Estimated visitor and vehicle count provided',
      'Entry and exit gate routing determined',
      'VIP guest safety protocols identified'
    ],
    documentNotice: 'Attach event agenda and anticipated VIP / visitor vehicle list.',
    quantityLabel: 'Number of security personnel requested',
    specsLabel: 'Patrol posts needed (Main Gate, Car Park, Sports Pavilion, Auditorium)',
    accessLabel: 'Visitor parking passes & gate registration desks',
    suggestedPlaceholderTitle: 'e.g. Security personnel for Inter-School Swimming Gala',
    suggestedPlaceholderDesc: 'State event hours, anticipated external visitors, parking requirements, and key risk points.',
    suggestedJustificationExample: 'Ensuring child protection and orderly traffic flow during inter-school tournament.'
  },

  // Facilities Management Services
  'repair-request': {
    id: 'repair-request',
    serviceName: 'Repair & Maintenance',
    turnaroundTime: '1–2 working days',
    noticeRequired: 'Immediate or planned maintenance',
    approvalsNeeded: 'Facilities Manager assessment',
    prerequisites: [
      'Exact room / building location verified',
      'Clear description of fault or physical damage',
      'Safety hazard flagged if live electrical / leak / broken glass involved'
    ],
    documentNotice: 'Photographs of the damage or broken fixture strongly recommended.',
    quantityLabel: 'Number of fixtures affected',
    specsLabel: 'Fixture type (AC unit, door handle, light tube, plumbing pipe, window latch)',
    accessLabel: 'Room access times (e.g. after school hours 4:00 PM or during break)',
    suggestedPlaceholderTitle: 'e.g. Repair air conditioning unit in Computer Lab 1',
    suggestedPlaceholderDesc: 'Detail room number, exact problem (leaking, no cooling, noisy), and best time for technician access.',
    suggestedJustificationExample: 'Classroom temperature exceeds safe operating levels for equipment and students.'
  },
  'furniture-request': {
    id: 'furniture-request',
    serviceName: 'Furniture or Room Layout',
    turnaroundTime: '2 working days',
    noticeRequired: '48 hours before setup date',
    approvalsNeeded: 'Estate Officer scheduling',
    prerequisites: [
      'Room availability confirmed with timetable manager',
      'Clear diagram or seating count provided',
      'Setup time and restoration time scheduled'
    ],
    documentNotice: 'Attach room floor plan or seating layout sketch if non-standard.',
    quantityLabel: 'Total number of chairs / exam desks / folding tables',
    specsLabel: 'Layout style (Exam rows, U-shape conference, Banqueting, Circle)',
    accessLabel: 'Loading bay and hall key access',
    suggestedPlaceholderTitle: 'e.g. 50 single exam desks and chairs setup for Mock Exams in Sports Hall',
    suggestedPlaceholderDesc: 'Specify room, layout specifications, delivery time, and when furniture should be cleared.',
    suggestedJustificationExample: 'Required for official National Exam Board mock assessments starting Monday.'
  },

  // Generic fallback
  'default': {
    id: 'default',
    serviceName: 'Standard Service Request',
    turnaroundTime: '2–3 working days',
    noticeRequired: '24–48 hours advance notice',
    approvalsNeeded: 'Relevant Department Head approval',
    prerequisites: [
      'Request must adhere to school operational and safety regulations',
      'Provide clear room location, dates, and contact person details',
      'Urgent requests require direct confirmation with department lead'
    ],
    documentNotice: 'Attach any relevant authorization forms, quotes, or scheduling memos.',
    quantityLabel: 'Quantity or scale required',
    specsLabel: 'Technical, physical, or logistical specifications',
    accessLabel: 'Access permissions, room entry, or system credentials needed',
    suggestedPlaceholderTitle: 'e.g. Service request for department operational support',
    suggestedPlaceholderDesc: 'Describe exactly what you require, timing constraints, and special handling instructions.',
    suggestedJustificationExample: 'Required to support uninterrupted student learning and administrative operations.'
  }
};

export function getServiceRequirements(
  serviceKey?: string,
  departmentName?: string
): ServiceRequirementDetail {
  if (serviceKey && SERVICE_REQUIREMENTS[serviceKey]) {
    return SERVICE_REQUIREMENTS[serviceKey];
  }

  // Check prefix or partial match
  if (serviceKey) {
    const foundKey = Object.keys(SERVICE_REQUIREMENTS).find(
      (k) => serviceKey.toLowerCase().includes(k) || k.includes(serviceKey.toLowerCase())
    );
    if (foundKey) return SERVICE_REQUIREMENTS[foundKey];
  }

  const base = SERVICE_REQUIREMENTS['default'];
  if (departmentName) {
    return {
      ...base,
      serviceName: `${departmentName} Service Request`,
      suggestedPlaceholderTitle: `e.g. Service assistance from ${departmentName}`,
      suggestedPlaceholderDesc: `Detail your specific requirements for the ${departmentName} team.`
    };
  }
  return base;
}
