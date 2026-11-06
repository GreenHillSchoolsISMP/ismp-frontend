import type {
  AppInfoDto,
  CampusDto,
  CategoryDto,
  DepartmentDto,
  DepartmentFaqsDto,
  GeneralFaqDto,
  HelpContentDto,
  IncidentTitleOptionDto,
  PopularDepartmentDto,
  ServiceDto,
  SubcategoryDto,
} from "../api/types";

/**
 * Local fallback catalogue.
 *
 * Catalogue hooks may opt into bundled display data when appropriate.
 * Features that display or submit backend-owned content and identifiers use
 * the API directly and do not substitute these rows after a failed request.
 *
 * This keeps the UI fully usable without a running backend while still showing
 * real data the moment the API comes back. The shapes deliberately mirror the
 * DRF serializers so the consuming hooks and pages need no changes.
 *
 * The content is the original hardcoded GreenHill catalogue, re-keyed to the
 * ids `seed_initial_configuration` creates so the bundled rows stay
 * interchangeable with the API rows. Any id the UI sends back to the API must
 * exist on the server — a mismatched one is rejected with
 * `Invalid pk "<id>" - object does not exist`.
 */

export const FALLBACK_DEPARTMENTS: DepartmentDto[] = [
  {
    id: 1,
    name: "ICT",
    description:
      "The ICT team keeps the school running: laptops, projectors, Wi-Fi, printers and every account you use.",
    short_name: "ICT",
    tagline: "Devices, network and classroom technology",
    about:
      "The ICT team keeps the school running: laptops, projectors, Wi-Fi, printers and every account you use.",
  },
  {
    id: 3,
    name: "Security",
    description:
      "Security handles access badges, visitor control, lockers, patrols and any safety concern on campus.",
    short_name: "Security",
    tagline: "Safety, access control and campus patrols",
    about:
      "Security handles access badges, visitor control, lockers, patrols and any safety concern on campus.",
  },
  {
    id: 2,
    name: "Facilities Management",
    description:
      "Facilities looks after the buildings, furniture, plumbing, electrical fittings and general repairs.",
    short_name: "Facilities",
    tagline: "Buildings, furniture and repairs",
    about:
      "Facilities looks after the buildings, furniture, plumbing, electrical fittings and general repairs.",
  },
  {
    id: 4,
    name: "Transport",
    description:
      "Transport manages school buses, routes, pick-up and drop-off, and transport for school trips.",
    short_name: "Transport",
    tagline: "Bus schedules, routes and trips",
    about:
      "Transport manages school buses, routes, pick-up and drop-off, and transport for school trips.",
  },
  {
    id: 5,
    name: "Student Affairs",
    description:
      "Student Affairs supports student wellbeing, behaviour, clubs, dormitory life and general student enquiries.",
    short_name: "Student Life",
    tagline: "Student welfare and discipline",
    about:
      "Student Affairs supports student wellbeing, behaviour, clubs, dormitory life and general student enquiries.",
  },
  {
    id: 7,
    name: "HR",
    description:
      "HR looks after staff records, leave, payroll queries, contracts and professional development.",
    short_name: "HR",
    tagline: "Staff records, leave and payroll",
    about:
      "HR looks after staff records, leave, payroll queries, contracts and professional development.",
  },
  {
    id: 6,
    name: "Administration",
    description:
      "Administration runs the front office, school records, admissions paperwork and general enquiries.",
    short_name: "Administration",
    tagline: "Front office, records and general enquiries",
    about:
      "Administration runs the front office, school records, admissions paperwork and general enquiries.",
  },
  {
    id: 8,
    name: "Marketing & Communication",
    description:
      "Marketing manages the school brand, publications, social media, events and internal communications.",
    short_name: "Marketing",
    tagline: "Brand, events and public information",
    about:
      "Marketing manages the school brand, publications, social media, events and internal communications.",
  },
  {
    id: 9,
    name: "Boarding & Pastoral",
    description:
      "Pastoral Care offers guidance, counselling and support for students, families and staff.",
    short_name: "Pastoral",
    tagline: "Wellbeing, guidance and support",
    about:
      "Pastoral Care offers guidance, counselling and support for students, families and staff.",
  },
];

/**
 * Incident catalogue per department, keyed by the backend department id.
 *
 * Category (the department) -> subcategory -> incident titles. The reporter
 * then describes the exact problem in their own words, e.g. ICT -> Individual
 * Hardware -> "Mouse/keyboard replacement" -> "My laptop fell down and the
 * mouse is no longer working".
 */
const INCIDENT_CATALOGUE: Record<number, Record<string, string[]>> = {
  // ICT
  1: {
    "Campus Outage": [
      "Entire campus internet down",
      "Core switch failure",
      "SIS/ERP down during exams/billing",
    ],
    "Classroom Tech Failure": [
      "Smartboard offline during scheduled classes",
      "Projector offline during scheduled classes",
      "Teacher PC offline during scheduled classes",
    ],
    "Individual Hardware": [
      "Single staff laptop faulty",
      "Printer jam",
      "Mouse/keyboard replacement",
    ],
    "Access/Software Provisioning": [
      "Routine password reset",
      "Standard software install",
      "New email account setup",
    ],
  },
  // Security
  3: {
    "Active Safety Breach": [
      "Unauthorised intruder",
      "Perimeter breach",
      "Fire alarm trigger",
    ],
    "Electronic Access Failure": [
      "Campus main gate barrier failure",
      "RFID keycard system down for dorms/labs",
    ],
    "Parking Management": [
      "Vehicle blocking emergency fire route",
      "Unauthorised bus bay parking",
      "Minor lot scrape",
    ],
    "Crime Scene Management": [
      "Stolen personal or school property",
      "Missing bike",
      "Lost wallet review",
    ],
  },
  // Facilities Management
  2: {
    "Critical Utility Breakdown": [
      "Total power outage",
      "Burst pipe flooding classrooms/labs",
      "Sewage backup",
    ],
    "Health & Structural Hazard": [
      "Broken window in classroom",
      "AC failure in server room",
      "Infirmary issues",
    ],
    "Routine Maintenance/Repair": [
      "Blown lightbulbs in hallway",
      "Door hinge repair",
      "Desk/chair wobbles",
    ],
    "Minor Aesthetic Requests": [
      "Wall touch-up painting",
      "Bulletin board mounting",
      "Non-essential furniture relocation",
    ],
  },
  // Transport
  4: {
    "Active Transit Breakdown": [
      "School bus breakdown with students on route",
      "Active vehicle collision",
    ],
    "Scheduled Run Unavailability": [
      "Designated route driver absent without cover",
      "Vehicle fails morning pre-trip check",
    ],
    "Fleet Maintenance/Repair": [
      "Scheduled oil change",
      "Brake pad wear",
      "Tire replacement",
      "Repair on idle bus",
    ],
    "Route & Schedule Changes": [
      "Parent request for bus stop alteration",
      "Field trip bus booking for next month",
    ],
  },
  // Student Affairs
  5: {
    "Student Health / Crisis": [
      "Medical emergency",
      "Missing student",
      "Severe safeguarding or bullying disclosure",
    ],
    "Disciplinary & Behaviour Case": [
      "Student conduct escalation",
      "Parent conference scheduling for infractions",
    ],
    "Welfare Inquiries & Requests": [
      "Locker allocation",
      "Student ID replacement",
      "General club/activity inquiries",
    ],
  },
  // HR
  7: {
    "Payroll/Contract Blocker": [
      "Monthly payroll run locked/failing on disbursement day",
    ],
    "Physical Altercation": [
      "Corporal punishment of students",
      "Altercation with staff",
    ],
    "Accidents (on/off campus)": ["Accident on campus", "Accident off campus"],
    "Onboarding/Covering": [
      "New teacher",
      "Teacher absence without coverage",
    ],
    "Staff Disciplinary/Grievance/Lack of Compliance": [
      "Formal workplace grievance filed",
      "Contract variation question",
      "Leave dispute",
    ],
    "Routine Inquiries & Records": [
      "Employment verification letter",
      "Leave balance query",
      "Medical insurance card update",
    ],
  },
  // Administration
  6: {
    "Core Exam/Academic Blocker": [
      "Missing national exam papers",
      "Critical courier failure",
    ],
    "Executive Meeting Logistics": [
      "Boardroom VC system failure before trustee/board meeting",
      "VIP event setup",
    ],
    "Document Processing & Records": [
      "Official transcript request",
      "Certifying letters",
      "Central archiving retrieval",
    ],
    "General Office Supplies": [
      "Restocking letterheads",
      "Toner cartridge requisition",
      "Meeting room booking",
    ],
  },
  // Marketing & Communication
  8: {
    "Severe Brand/PR Emergency": [
      "Viral negative social media post",
      "Press arriving on campus regarding incident",
      "Major media misquote",
    ],
    "Escalated Parent Relations": [
      "Parents threatening legal or public action over unresolved complaints (academic, matron care, segregation)",
    ],
    "Digital Platform Outage": [
      "Public website down during open enrolment week",
      "Bulk parent SMS notification gateway offline",
    ],
  },
  // Boarding & Pastoral
  9: {
    "Residential Emergency": [
      "Nighttime dormitory fire",
      "Missing boarder after curfew",
      "Suspected outbreak of illness in dorms",
    ],
    "Living Condition Failure": [
      "Complete loss of water/power in dormitories",
      "Broken exterior dormitory security door/lock",
      "Sewer leak",
    ],
    "Pastoral & Matron Care Issue": [
      "Parent complaint regarding matron neglect",
      "Unsanitary dorm conditions",
      "Missing student laundry batch",
    ],
    "Boarder Welfare/Conflict": [
      "Dorm room disputes",
      "Broken bed frame",
      "Faulty personal locker in boarding room",
    ],
  },
};

/**
 * Service types per department, used as the service request list. Keyed by the
 * backend department id.
 */
const SERVICE_TYPES: Record<number, string[]> = {
  1: [
    "Borrow a device",
    "New account setup",
    "Software installation",
    "A/V support for an event",
    "Data export / report",
    "Other ICT service",
  ],
  3: [
    "New ID badge",
    "Security cover for an event",
    "Lock or key change",
    "Extra patrol request",
    "Other security service",
  ],
  2: [
    "Furniture request",
    "Room setup for an event",
    "Signage / notice boards",
    "Deep cleaning",
    "Other facilities service",
  ],
  4: [
    "Bus stop change",
    "Transport for a school trip",
    "New bus registration",
    "Other transport service",
  ],
  5: [
    "Join a club",
    "Counselling appointment",
    "Uniform request",
    "Other student service",
  ],
  7: [
    "Leave application",
    "Payroll query",
    "Training / professional development",
    "Staff ID or record update",
    "Other HR service",
  ],
  6: [
    "Documents / letters",
    "Fees / billing",
    "Admissions enquiry",
    "Book a meeting",
    "Other administration service",
  ],
  8: [
    "Design request",
    "Event communications",
    "Photography / video",
    "Website update",
    "Other marketing service",
  ],
  9: [
    "Confidential appointment",
    "Family support session",
    "Devotion / assembly support",
    "Other pastoral service",
  ],
};

/** One category per department (the "Category" column of the catalogue). */
export const FALLBACK_CATEGORIES: CategoryDto[] = FALLBACK_DEPARTMENTS.map(
  (department) => ({
    id: department.id,
    name: department.name,
    description: "",
    department: department.id,
    department_name: department.name,
  })
);

/**
 * Subcategories keyed by the (stringified) category id, which equals the
 * department id. Subcategory ids are `departmentId * 100 + n`.
 */
export const FALLBACK_SUBCATEGORIES: Record<string, SubcategoryDto[]> =
  Object.fromEntries(
    FALLBACK_DEPARTMENTS.map((department) => [
      String(department.id),
      Object.keys(INCIDENT_CATALOGUE[department.id] ?? {}).map(
        (name, index) => ({
          id: department.id * 100 + index + 1,
          name,
          priority: "P3",
          sla: "24 hours",
          description: "",
          category: department.id,
          category_name: department.name,
          department: department.id,
          department_name: department.name,
        })
      ),
    ])
  );

/**
 * Incident title options keyed by the (stringified) subcategory id, mirroring
 * `GET /api/v1/incident-title-options/?subcategory=<id>`. Option ids are
 * `subcategoryId * 100 + n`.
 */
export const FALLBACK_INCIDENT_TITLE_OPTIONS: Record<
  string,
  IncidentTitleOptionDto[]
> = Object.fromEntries(
  Object.values(FALLBACK_SUBCATEGORIES)
    .flat()
    .map((subcategory) => {
      const titles =
        INCIDENT_CATALOGUE[subcategory.department as number]?.[
          subcategory.name
        ] ?? [];
      return [
        String(subcategory.id),
        titles.map((title, index) => ({
          id: subcategory.id * 100 + index + 1,
          title,
          subcategory: subcategory.id,
        })),
      ];
    })
);

export const FALLBACK_SERVICES: ServiceDto[] = FALLBACK_DEPARTMENTS.flatMap(
  (department) =>
    (SERVICE_TYPES[department.id] ?? []).map((name, index) => ({
      id: department.id * 100 + index + 1,
      name,
      description: name,
      category: department.id,
      category_name: department.name,
      department: department.id,
      department_name: department.name,
      approval_person: "",
      fulfilment_target: "",
      requirements: "",
      eligibility: "",
      requires_purchase: false,
    }))
);

/**
 * Mirrors the seeded backend campuses, ids included: the report form sends the
 * chosen campus id to the API, so every bundled row has to be a real one.
 */
export const FALLBACK_CAMPUSES: CampusDto[] = [
  { id: 1, name: "Greenhill Kibuli", location: "Kibuli" },
  { id: 2, name: "Greenhill International", location: "Kansanga" },
  { id: 3, name: "Greenhill Buwaate", location: "Buwaate" },
];

/** FAQs keyed by department name, matching the backend `/faqs/` contract. */
export const FALLBACK_FAQS: DepartmentFaqsDto = {
  ICT: [
    {
      question: "How do I report an incident?",
      answer:
        'Open the Report Incident card on the home page, choose "ICT / Technology", pick the closest subcategory, describe the problem and submit. You will receive a ticket number instantly.',
    },
    {
      question: "How quickly are ICT issues resolved?",
      answer:
        "Classroom technology and network issues are handled within the same working day. Hardware repairs that need parts may take 2-3 working days.",
    },
    {
      question: "I forgot my school email password. What should I do?",
      answer:
        'Submit a request under ICT with the subcategory "Email / Account Access". The team will verify your identity and reset the password.',
    },
    {
      question: "Can I borrow a device for a lesson?",
      answer:
        "Yes. Submit a service request at least 24 hours in advance and mention the lesson and time you need the device.",
    },
  ],
  Security: [
    {
      question: "What are the security procedures?",
      answer:
        "All visitors sign in at the gate and wear a visitor badge. Staff carry their ID badge at all times and report anything unusual immediately.",
    },
    {
      question: "How do I report a lost ID badge?",
      answer:
        'Report it as an incident under Security with the subcategory "Access / ID badge" so the badge can be deactivated right away.',
    },
    {
      question: "Who do I call in an emergency?",
      answer:
        "Use the campus emergency line or report it as an incident. Emergencies are treated with the highest priority.",
    },
  ],
  "Facilities Management": [
    {
      question: "How do I request a repair?",
      answer:
        "Submit a service request under Facilities, describe the repair and include the room number so the team can find it quickly.",
    },
    {
      question: "How long do repairs take?",
      answer:
        "Minor repairs are usually completed within 1-2 working days. Larger works are scheduled and you will be notified of the date.",
    },
    {
      question: "Can I request extra furniture?",
      answer:
        'Yes. Use the "Furniture" service type and list the items and quantities you need.',
    },
  ],
  Transport: [
    {
      question: "What are the bus schedules?",
      answer:
        "Morning pick-up starts at 6:30 AM and the afternoon drop-off leaves campus at 3:45 PM. The route list is published at the start of every term.",
    },
    {
      question: "How do I change my child's bus stop?",
      answer:
        'Submit a service request under Transport with the subcategory "Bus stop change" at least a day before the new stop is needed.',
    },
    {
      question: "The bus is late or did not arrive. What do I do?",
      answer:
        "Report it as an incident so the transport office can trace the route and contact the driver immediately.",
    },
  ],
  "Student Affairs": [
    {
      question: "What are the student rules?",
      answer:
        "Students follow the code of conduct in the student handbook: punctuality, uniform, respect for others and care of school property.",
    },
    {
      question: "How do I report a bullying concern?",
      answer:
        "Report it as an incident straight away. Reports are confidential and the Student Affairs team responds the same day.",
    },
    {
      question: "How can a student join a club?",
      answer:
        "Submit a service request with the club name. Places are confirmed by the club coordinator.",
    },
  ],
  HR: [
    {
      question: "How do I apply for leave?",
      answer:
        'Submit a service request under HR with the subcategory "Leave application" and attach the dates you need.',
    },
    {
      question: "When is payroll processed?",
      answer:
        "Payroll closes on the 20th of every month and salaries are paid on the last working day.",
    },
    {
      question: "I have a query about my payslip.",
      answer:
        'Raise it as a request under HR with the subcategory "Payroll query" and the month you are asking about.',
    },
  ],
  Administration: [
    {
      question: "How do I reach the admin?",
      answer:
        "Use this portal to submit a request, or visit the front office during opening hours (7:30 AM - 4:30 PM).",
    },
    {
      question: "How do I get a transcript or school letter?",
      answer:
        'Submit a service request under Administration with the subcategory "Documents / letters" and allow 2 working days.',
    },
    {
      question: "Where do I pay school fees?",
      answer:
        'Fees are paid at the bursary or by bank transfer. Use the "Fees / billing" service type for any billing question.',
    },
  ],
  "Marketing & Communication": [
    {
      question: "How do I request a poster or flyer?",
      answer:
        'Submit a service request under Marketing with the subcategory "Design request" and include the wording and any images.',
    },
    {
      question: "How do I get an event announced?",
      answer:
        'Use the "Event communications" service type at least a week before the event so it can be scheduled.',
    },
    {
      question: "Who approves content for social media?",
      answer:
        "All posts are approved by the Marketing lead before they are published.",
    },
  ],
  "Boarding & Pastoral": [
    {
      question: "Can I speak to someone confidentially?",
      answer:
        "Yes. Submit a service request under Pastoral Care and the team will arrange a private appointment.",
    },
    {
      question: "How do I refer a student for support?",
      answer:
        'Report it as an incident with the subcategory "Wellbeing referral". All referrals are handled sensitively.',
    },
    {
      question: "Do you support families as well as students?",
      answer: "Yes. Pastoral Care works with students, families and staff.",
    },
  ],
};

/** Help content for the home page info modals, keyed like `/help/<key>/`. */
export const FALLBACK_HELP: Record<string, HelpContentDto> = {
  "report-incident": {
    title: "What is an incident?",
    text: "An incident is anything that has gone wrong and needs to be fixed or investigated - a fault, a hazard, or a safety or welfare concern.",
    sections: [
      {
        heading: "Signs",
        text: "Something is broken, unsafe or not working as it should.",
      },
      {
        heading: "Response",
        text: "It usually needs a quick response, so it is logged and tracked.",
      },
      {
        heading: "Ticket number",
        text: "You get a ticket number as soon as you submit it.",
      },
      {
        heading: "Examples",
        text: "A projector that will not switch on, a water leak, a bullying concern, a bus that did not arrive.",
      },
    ],
  },
  "request-service": {
    title: "What is a service request?",
    text: "A service request is a planned ask - you want something done, arranged or supplied and there is no urgent fault to fix.",
    sections: [
      {
        heading: "Signs",
        text: "Nothing is broken; you are requesting something you need.",
      },
      {
        heading: "Notice",
        text: "These are scheduled, so please give as much notice as you can.",
      },
      {
        heading: "Tracking",
        text: "You still get a ticket number and can track progress.",
      },
      {
        heading: "Examples",
        text: "Extra chairs for assembly, a new ID badge, a design for a poster, borrow a device for a lesson.",
      },
    ],
  },
};


/* ------------------------------------------------------------------ */
/* Content the backend owns but that must still render offline         */
/* ------------------------------------------------------------------ */

/**
 * The general/popular FAQs (`GET /api/v1/faqs/popular/`).
 * Copied from the backend's `seed_app_content` command, which holds the same
 * four entries that used to live in the frontend's `content.ts`.
 */
export const FALLBACK_GENERAL_FAQS: GeneralFaqDto[] = [
  {
    id: 1,
    question: "How do I report an incident?",
    answer:
      "Open Report Incident, choose the department the issue belongs to, pick the closest subcategory, describe what happened and submit. You will get a ticket number straight away.",
  },
  {
    id: 2,
    question: "How to request a service?",
    answer:
      "Open Request Service, choose the department, pick the service you need, add the details and submit. Requests are scheduled by the department.",
  },
  {
    id: 3,
    question: "What are the security procedures?",
    answer:
      "All visitors sign in at the gate and wear a visitor badge. Staff carry their ID badge at all times and report anything unusual immediately.",
  },
  {
    id: 4,
    question: "How can I check my ticket status?",
    answer:
      "Enter your ticket number in the Track Ticket box on the home page, or open Requests to see everything you have submitted, with live statuses.",
  },
];

/** Short names of the departments highlighted in the "Popular Category" row. */
export const FALLBACK_POPULAR_SHORT_NAMES = ["ICT", "Facilities"] as const;

/** The popular departments, flattened into the shape of the API rows. */
export const FALLBACK_POPULAR_DEPARTMENTS: PopularDepartmentDto[] =
  FALLBACK_POPULAR_SHORT_NAMES.map((shortName) => {
    const department =
      FALLBACK_DEPARTMENTS.find((item) =>
        item.short_name.toLowerCase().startsWith(shortName.toLowerCase())
      ) ?? FALLBACK_DEPARTMENTS[0];
    return {
      id: department.id,
      name: department.name,
      short_name: shortName,
      tagline: department.tagline,
      description: department.description,
    };
  });

/** Version, support address and legal links (`GET /api/v1/app-info/`). */
export const FALLBACK_APP_INFO: AppInfoDto = {
  application: "GreenHill ISMP",
  version: "1.4.0",
  build: "2026.10.12",
  environment: "Production",
  support_email: "support@greenhill.edu",
  links: [
    {
      label: "Terms of use",
      description: "How the service desk may be used.",
      url: "/faqs",
      icon: "book-open",
    },
    {
      label: "Privacy notice",
      description: "What we record and why.",
      url: "/faqs",
      icon: "shield-check",
    },
    {
      label: "Open-source licences",
      description: "Libraries this app is built on.",
      url: "/faqs",
      icon: "info",
    },
  ],
};
