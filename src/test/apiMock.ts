import { vi } from "vitest";
import { apiClient } from "../api/client";
import type {
  CampusDto,
  CategoryDto,
  DepartmentDto,
  DepartmentFaqsDto,
  HelpContentDto,
  IncidentDto,
  ServiceDto,
  SubcategoryDto,
  TicketDto,
  TrackTicketDto,
} from "../api/types";

/**
 * Fixture payloads that mirror the Django API. Tests install the mock below so
 * components can be exercised without a running backend.
 */
export const FIXTURES = {
  departments: [
    { id: 1, name: "ICT", description: "Technology" },
    { id: 2, name: "Facilities Management", description: "Buildings" },
    { id: 3, name: "Security", description: "Safety" },
    { id: 4, name: "Transport", description: "Buses" },
    { id: 5, name: "Student Affairs", description: "Welfare" },
  ] as DepartmentDto[],

  campuses: [
    { id: 1, name: "Greenhill Kibuli", location: "Kibuli" },
    { id: 2, name: "Greenhill International", location: "Kansanga" },
  ] as CampusDto[],

  categories: [
    {
      id: 10,
      name: "Campus Outage",
      description: "",
      department: 1,
      department_name: "ICT",
    },
    {
      id: 11,
      name: "Classroom Tech Failure",
      description: "",
      department: 1,
      department_name: "ICT",
    },
  ] as CategoryDto[],

  subcategories: {
    10: [
      {
        id: 100,
        name: "Network Outage",
        priority: "P1",
        sla: "2-4 hours",
        description: "",
      },
    ],
    11: [
      {
        id: 101,
        name: "Projector Failure",
        priority: "P2",
        sla: "4-8 hours",
        description: "",
      },
    ],
  } as Record<number, SubcategoryDto[]>,

  services: [
    {
      id: 20,
      name: "New ID Badge",
      description: "Replacement badges",
      category: 10,
      category_name: "Access Control",
      department: 2,
      department_name: "Facilities Management",
      approval_person: "Facilities Manager",
      fulfilment_target: "3 working days",
      requirements: "Photo",
      eligibility: "All staff",
      requires_purchase: false,
    },
  ] as ServiceDto[],

  faqs: {
    ICT: [
      {
        question: "How do I request ICT support?",
        answer: "Submit an incident and the ICT team will respond.",
      },
    ],
    Facilities: [
      {
        question: "How do I report a maintenance problem?",
        answer: "Use the report incident form and pick Facilities.",
      },
    ],
    Security: [
      {
        question: "How do I report a security concern?",
        answer: "Report it immediately to the security desk.",
      },
    ],
    Transport: [
      {
        question: "How do I report a transport problem?",
        answer: "Log a transport incident so the team can follow up.",
      },
    ],
  } as DepartmentFaqsDto,

  help: {
    "report-incident": {
      title: "Report an Incident",
      text: "Use this option to report a problem that needs attention.",
      sections: [
        { heading: "What to include", text: "A clear title and location." },
      ],
    },
    "request-service": {
      title: "Request a Service",
      text: "Use this option to request a school service.",
      sections: [
        { heading: "Choosing a service", text: "Pick the closest match." },
      ],
    },
  } as Record<string, HelpContentDto>,

  tickets: {
    "INC-TEST-1": {
      ticket_number: "INC-TEST-1",
      title: "Projector will not power on",
      status: "IN_PROGRESS",
      progress_message: "Your incident is being worked on by the service team.",
      priority: "P2",
      sla: "4-8 hours",
      department_name: "ICT",
      category_name: "Classroom Tech Failure",
      campus_name: "Greenhill Kibuli",
      last_updated: new Date().toISOString(),
    },
  } as Record<string, TrackTicketDto>,

  createdIncident: {
    id: 1,
    department: 1,
    department_name: "ICT",
    category: 11,
    category_name: "Classroom Tech Failure",
    subcategory: 101,
    subcategory_name: "Projector Failure",
    campus: 1,
    campus_name: "Greenhill Kibuli",
    reporter_name: "Okello John",
    reporter_email: "okello.john@greenhill.edu",
    reporter_phone: "+256 72 000 0000",
    title: "Projector will not power on",
    location: "Classroom 2A",
    required_by: null,
    description: "The projector does not switch on.",
    priority: "P2",
    sla: "4-8 hours",
    ticket_number: "INC-TEST-1",
    status: "OPEN",
    created_at: new Date().toISOString(),
    attachment_count: 0,
  } as IncidentDto,

  createdTicket: {
    id: 2,
    ticketNumber: "SRV-TEST-1",
    ticket_type: "SERVICE",
    status: "OPEN",
    service: 20,
    category: "Access Control",
    description: "New ID badge",
    reportedBy: "Okello John",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  } as TicketDto,
};

function notFound(message: string) {
  return Object.assign(new Error(message), {
    isAxiosError: true,
    response: { status: 404, data: { error: message } },
  });
}

/**
 * Replaces every network call the app makes with fixture data.
 * Call `vi.restoreAllMocks()` in `afterEach` to undo it.
 */
export function installApiMock() {
  vi.spyOn(apiClient, "get").mockImplementation((async (url: string) => {
    if (url === "/departments/") return { data: FIXTURES.departments };
    if (url === "/campuses/") return { data: FIXTURES.campuses };
    if (url === "/faqs/") return { data: FIXTURES.faqs };
    if (url === "/categories/") return { data: FIXTURES.categories };

    if (url.startsWith("/categories/") && url.endsWith("/subcategories/")) {
      const id = Number(url.split("/")[2]);
      return { data: FIXTURES.subcategories[id] ?? [] };
    }

    if (url === "/services/") return { data: FIXTURES.services };

    if (url.startsWith("/help/")) {
      const key = decodeURIComponent(url.split("/")[2]);
      const content = FIXTURES.help[key];
      if (!content) throw notFound("Help content not found.");
      return { data: content };
    }

    if (url.startsWith("/tickets/track/")) {
      const number = decodeURIComponent(url.split("/")[3]);
      const ticket = FIXTURES.tickets[number];
      if (!ticket) throw notFound("Ticket not found");
      return { data: ticket };
    }

    throw new Error(`Unmocked API GET: ${url}`);
  }) as never);

  vi.spyOn(apiClient, "post").mockImplementation((async (url: string) => {
    if (url === "/services/") return { data: FIXTURES.createdTicket };
    if (url === "/incidents/") return { data: FIXTURES.createdIncident };
    throw new Error(`Unmocked API POST: ${url}`);
  }) as never);
}
