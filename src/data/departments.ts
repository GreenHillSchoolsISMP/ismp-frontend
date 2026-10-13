import ictImage from '../assets/ict.png';
import securityImage from '../assets/security.png';
import facilitiesImage from '../assets/facilities mgt.png';
import transportImage from '../assets/transport.png';
import studentAffairsImage from '../assets/student affairs.png';
import hrImage from '../assets/HR.png';
import administrationImage from '../assets/administration.png';
import marketingImage from '../assets/marketing.png';
import pastoralImage from '../assets/pastoral.png';

export interface Option {
  value: string;
  label: string;
}

export interface Faq {
  q: string;
  a: string;
}

export interface Department {
  id: string;
  name: string;
  shortName: string;
  image: string;
  tagline: string;
  about: string;
  faqs: Faq[];
  incidentTypes: Option[];
  serviceTypes: Option[];
}

/**
 * Departments are the backbone of the app: they drive the incident categories,
 * the service categories and the per-department FAQ pages.
 *
 * NOTE: the ICT `incidentTypes` list is covered by the existing test suite —
 * keep the values/labels in sync with `IncidentReportForm.test.tsx`.
 */
export const DEPARTMENTS: Department[] = [
  {
    id: 'ict',
    name: 'ICT / Technology',
    shortName: 'ICT',
    image: ictImage,
    tagline: 'Devices, network and classroom technology',
    about:
      'The ICT team keeps the school running: laptops, projectors, Wi-Fi, printers and every account you use.',
    faqs: [
      {
        q: 'How do I report an incident?',
        a: 'Open the Report Incident card on the home page, choose "ICT / Technology", pick the closest subcategory, describe the problem and submit. You will receive a ticket number instantly.',
      },
      {
        q: 'How quickly are ICT issues resolved?',
        a: 'Classroom technology and network issues are handled within the same working day. Hardware repairs that need parts may take 2-3 working days.',
      },
      {
        q: 'I forgot my school email password. What should I do?',
        a: 'Submit a request under ICT with the subcategory "Email / Account Access". The team will verify your identity and reset the password.',
      },
      {
        q: 'Can I borrow a device for a lesson?',
        a: 'Yes. Submit a service request at least 24 hours in advance and mention the lesson and time you need the device.',
      },
    ],
    incidentTypes: [
      { value: 'hardware', label: 'Hardware' },
      { value: 'software', label: 'Software' },
      { value: 'network', label: 'Network' },
      { value: 'power', label: 'Power' },
      { value: 'classroom-tech', label: 'Classroom Tech / A/V' },
      { value: 'email-account', label: 'Email / Account Access' },
      { value: 'printer-copier', label: 'Printer / Copier' },
      { value: 'internet', label: 'Internet Connectivity' },
      { value: 'wifi', label: 'Wi-Fi' },
      { value: 'phone-comms', label: 'Phone / Communication' },
      { value: 'other-ict', label: 'Other (ICT)' },
    ],
    serviceTypes: [
      { value: 'device-loan', label: 'Borrow a device' },
      { value: 'account-setup', label: 'New account setup' },
      { value: 'software-install', label: 'Software installation' },
      { value: 'av-support', label: 'A/V support for an event' },
      { value: 'data-export', label: 'Data export / report' },
      { value: 'other-service', label: 'Other ICT service' },
    ],
  },
  {
    id: 'security',
    name: 'Security',
    shortName: 'Security',
    image: securityImage,
    tagline: 'Safety, access control and campus patrols',
    about:
      'Security handles access badges, visitor control, lockers, patrols and any safety concern on campus.',
    faqs: [
      {
        q: 'What are the security procedures?',
        a: 'All visitors sign in at the gate and wear a visitor badge. Staff carry their ID badge at all times and report anything unusual immediately.',
      },
      {
        q: 'How do I report a lost ID badge?',
        a: 'Report it as an incident under Security with the subcategory "Access / ID badge" so the badge can be deactivated right away.',
      },
      {
        q: 'Who do I call in an emergency?',
        a: 'Use the campus emergency line or report it as an incident. Emergencies are treated with the highest priority.',
      },
    ],
    incidentTypes: [
      { value: 'access-badge', label: 'Access / ID badge' },
      { value: 'unlocked-door', label: 'Unlocked or broken door' },
      { value: 'visitor-concern', label: 'Visitor concern' },
      { value: 'theft', label: 'Theft' },
      { value: 'safety-hazard', label: 'Safety hazard' },
      { value: 'cctv', label: 'CCTV issue' },
      { value: 'other-security', label: 'Other (Security)' },
    ],
    serviceTypes: [
      { value: 'new-badge', label: 'New ID badge' },
      { value: 'event-security', label: 'Security cover for an event' },
      { value: 'lock-change', label: 'Lock or key change' },
      { value: 'patrol-request', label: 'Extra patrol request' },
      { value: 'other-security-service', label: 'Other security service' },
    ],
  },
  {
    id: 'facilities',
    name: 'Facilities Management',
    shortName: 'Facilities',
    image: facilitiesImage,
    tagline: 'Buildings, furniture and repairs',
    about:
      'Facilities looks after the buildings, furniture, plumbing, electrical fittings and general repairs.',
    faqs: [
      {
        q: 'How do I request a repair?',
        a: 'Submit a service request under Facilities, describe the repair and include the room number so the team can find it quickly.',
      },
      {
        q: 'How long do repairs take?',
        a: 'Minor repairs are usually completed within 1-2 working days. Larger works are scheduled and you will be notified of the date.',
      },
      {
        q: 'Can I request extra furniture?',
        a: 'Yes. Use the "Furniture" service type and list the items and quantities you need.',
      },
    ],
    incidentTypes: [
      { value: 'plumbing', label: 'Plumbing / water leak' },
      { value: 'electrical', label: 'Electrical fault' },
      { value: 'broken-furniture', label: 'Broken furniture' },
      { value: 'air-conditioning', label: 'Air conditioning' },
      { value: 'cleaning', label: 'Cleaning required' },
      { value: 'building-damage', label: 'Building damage' },
      { value: 'other-facilities', label: 'Other (Facilities)' },
    ],
    serviceTypes: [
      { value: 'furniture', label: 'Furniture request' },
      { value: 'room-setup', label: 'Room setup for an event' },
      { value: 'signage', label: 'Signage / notice boards' },
      { value: 'deep-clean', label: 'Deep cleaning' },
      { value: 'other-facilities-service', label: 'Other facilities service' },
    ],
  },
  {
    id: 'transport',
    name: 'Transport',
    shortName: 'Transport',
    image: transportImage,
    tagline: 'Bus schedules, routes and trips',
    about:
      'Transport manages school buses, routes, pick-up and drop-off, and transport for school trips.',
    faqs: [
      {
        q: 'What are the bus schedules?',
        a: 'Morning pick-up starts at 6:30 AM and the afternoon drop-off leaves campus at 3:45 PM. The route list is published at the start of every term.',
      },
      {
        q: 'How do I change my child\u2019s bus stop?',
        a: 'Submit a service request under Transport with the subcategory "Bus stop change" at least a day before the new stop is needed.',
      },
      {
        q: 'The bus is late or did not arrive. What do I do?',
        a: 'Report it as an incident so the transport office can trace the route and contact the driver immediately.',
      },
    ],
    incidentTypes: [
      { value: 'bus-late', label: 'Bus late / did not arrive' },
      { value: 'route-problem', label: 'Route problem' },
      { value: 'driver-concern', label: 'Driver concern' },
      { value: 'vehicle-fault', label: 'Vehicle fault' },
      { value: 'lost-item', label: 'Item left on the bus' },
      { value: 'other-transport', label: 'Other (Transport)' },
    ],
    serviceTypes: [
      { value: 'bus-stop-change', label: 'Bus stop change' },
      { value: 'trip-transport', label: 'Transport for a school trip' },
      { value: 'new-registration', label: 'New bus registration' },
      { value: 'other-transport-service', label: 'Other transport service' },
    ],
  },
  {
    id: 'student-affairs',
    name: 'Student Affairs',
    shortName: 'Student Life',
    image: studentAffairsImage,
    tagline: 'Student welfare and discipline',
    about:
      'Student Affairs supports student wellbeing, behaviour, clubs, dormitory life and general student enquiries.',
    faqs: [
      {
        q: 'What are the student rules?',
        a: 'Students follow the code of conduct in the student handbook: punctuality, uniform, respect for others and care of school property.',
      },
      {
        q: 'How do I report a bullying concern?',
        a: 'Report it as an incident straight away. Reports are confidential and the Student Affairs team responds the same day.',
      },
      {
        q: 'How can a student join a club?',
        a: 'Submit a service request with the club name. Places are confirmed by the club coordinator.',
      },
    ],
    incidentTypes: [
      { value: 'bullying', label: 'Bullying or harassment' },
      { value: 'welfare', label: 'Student welfare concern' },
      { value: 'behaviour', label: 'Behaviour / discipline' },
      { value: 'lost-property', label: 'Lost property' },
      { value: 'dormitory', label: 'Dormitory issue' },
      { value: 'other-students', label: 'Other (Student Affairs)' },
    ],
    serviceTypes: [
      { value: 'club-join', label: 'Join a club' },
      { value: 'counselling', label: 'Counselling appointment' },
      { value: 'uniform', label: 'Uniform request' },
      { value: 'other-student-service', label: 'Other student service' },
    ],
  },
  {
    id: 'hr',
    name: 'Human Resources',
    shortName: 'HR',
    image: hrImage,
    tagline: 'Staff records, leave and payroll',
    about:
      'HR looks after staff records, leave, payroll queries, contracts and professional development.',
    faqs: [
      {
        q: 'How do I apply for leave?',
        a: 'Submit a service request under HR with the subcategory "Leave application" and attach the dates you need.',
      },
      {
        q: 'When is payroll processed?',
        a: 'Payroll closes on the 20th of every month and salaries are paid on the last working day.',
      },
      {
        q: 'I have a query about my payslip.',
        a: 'Raise it as a request under HR with the subcategory "Payroll query" and the month you are asking about.',
      },
    ],
    incidentTypes: [
      { value: 'payroll-error', label: 'Payroll error' },
      { value: 'staff-welfare', label: 'Staff welfare concern' },
      { value: 'workplace-safety', label: 'Workplace safety' },
      { value: 'staff-misconduct', label: 'Misconduct report' },
      { value: 'other-hr', label: 'Other (HR)' },
    ],
    serviceTypes: [
      { value: 'leave', label: 'Leave application' },
      { value: 'payroll-query', label: 'Payroll query' },
      { value: 'training', label: 'Training / professional development' },
      { value: 'staff-id', label: 'Staff ID or record update' },
      { value: 'other-hr-service', label: 'Other HR service' },
    ],
  },
  {
    id: 'administration',
    name: 'Administration',
    shortName: 'Administration',
    image: administrationImage,
    tagline: 'Front office, records and general enquiries',
    about:
      'Administration runs the front office, school records, admissions paperwork and general enquiries.',
    faqs: [
      {
        q: 'How do I reach the admin?',
        a: 'Use this portal to submit a request, or visit the front office during opening hours (7:30 AM - 4:30 PM).',
      },
      {
        q: 'How do I get a transcript or school letter?',
        a: 'Submit a service request under Administration with the subcategory "Documents / letters" and allow 2 working days.',
      },
      {
        q: 'Where do I pay school fees?',
        a: 'Fees are paid at the bursary or by bank transfer. Use the "Fees / billing" service type for any billing question.',
      },
    ],
    incidentTypes: [
      { value: 'records-error', label: 'Record / data error' },
      { value: 'document-missing', label: 'Missing document' },
      { value: 'office-access', label: 'Office access issue' },
      { value: 'other-admin', label: 'Other (Administration)' },
    ],
    serviceTypes: [
      { value: 'documents', label: 'Documents / letters' },
      { value: 'fees', label: 'Fees / billing' },
      { value: 'admissions', label: 'Admissions enquiry' },
      { value: 'meeting', label: 'Book a meeting' },
      { value: 'other-admin-service', label: 'Other administration service' },
    ],
  },
  {
    id: 'marketing',
    name: 'Marketing & Communications',
    shortName: 'Marketing',
    image: marketingImage,
    tagline: 'Brand, events and public information',
    about:
      'Marketing manages the school brand, publications, social media, events and internal communications.',
    faqs: [
      {
        q: 'How do I request a poster or flyer?',
        a: 'Submit a service request under Marketing with the subcategory "Design request" and include the wording and any images.',
      },
      {
        q: 'How do I get an event announced?',
        a: 'Use the "Event communications" service type at least a week before the event so it can be scheduled.',
      },
      {
        q: 'Who approves content for social media?',
        a: 'All posts are approved by the Marketing lead before they are published.',
      },
    ],
    incidentTypes: [
      { value: 'brand-misuse', label: 'Brand / logo misuse' },
      { value: 'website-issue', label: 'Website issue' },
      { value: 'comms-error', label: 'Incorrect public information' },
      { value: 'other-marketing', label: 'Other (Marketing)' },
    ],
    serviceTypes: [
      { value: 'design', label: 'Design request' },
      { value: 'event-comms', label: 'Event communications' },
      { value: 'photography', label: 'Photography / video' },
      { value: 'website-update', label: 'Website update' },
      { value: 'other-marketing-service', label: 'Other marketing service' },
    ],
  },
  {
    id: 'pastoral',
    name: 'Pastoral Care',
    shortName: 'Pastoral',
    image: pastoralImage,
    tagline: 'Wellbeing, guidance and support',
    about:
      'Pastoral Care offers guidance, counselling and support for students, families and staff.',
    faqs: [
      {
        q: 'Can I speak to someone confidentially?',
        a: 'Yes. Submit a service request under Pastoral Care and the team will arrange a private appointment.',
      },
      {
        q: 'How do I refer a student for support?',
        a: 'Report it as an incident with the subcategory "Wellbeing referral". All referrals are handled sensitively.',
      },
      {
        q: 'Do you support families as well as students?',
        a: 'Yes. Pastoral Care works with students, families and staff.',
      },
    ],
    incidentTypes: [
      { value: 'wellbeing', label: 'Wellbeing referral' },
      { value: 'grief', label: 'Grief or bereavement support' },
      { value: 'family', label: 'Family concern' },
      { value: 'chaplaincy', label: 'Chaplaincy request' },
      { value: 'other-pastoral', label: 'Other (Pastoral Care)' },
    ],
    serviceTypes: [
      { value: 'appointment', label: 'Confidential appointment' },
      { value: 'family-support', label: 'Family support session' },
      { value: 'devotion', label: 'Devotion / assembly support' },
      { value: 'other-pastoral-service', label: 'Other pastoral service' },
    ],
  },
];

export function getDepartment(id: string | undefined): Department | undefined {
  if (!id) return undefined;
  return DEPARTMENTS.find((department) => department.id === id);
}
