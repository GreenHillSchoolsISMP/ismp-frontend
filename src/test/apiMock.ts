import { vi } from "vitest";
import { apiClient } from "../api/client";
import type { CertificateSummary, StaffCertificate } from "../api/certificates";
import {
  FALLBACK_ATTACHMENT_RULES,
  type AttachmentRules,
} from "../utils/attachmentRules";
import type {
  ActiveContextDto,
  AppInfoDto,
  BinTicketListDto,
  CampusDto,
  CategoryDto,
  ContextBootstrapDto,
  ContextOptionDto,
  ContextPlacementDto,
  DepartmentDto,
  DepartmentFaqsDto,
  GeneralFaqDto,
  HelpContentDto,
  IncidentDto,
  IncidentTitleOptionDto,
  NotificationDto,
  PopularDepartmentDto,
  ProfileDto,
  ServiceCategoryDto,
  ServiceDto,
  ServiceSubcategoryDto,
  SchoolDto,
  SubcategoryDto,
  TicketDto,
  TrackTicketDto,
  UserSessionDto,
} from "../api/types";

/**
 * Fixture payloads that mirror the Django API. Tests install the mock below so
 * components can be exercised without a running backend.
 */

/** The active-context answer the backend gives for one placement. */
function activeFor(
  roleCode: string,
  roleLabel: string,
  placement: ContextPlacementDto
): ActiveContextDto {
  return {
    role_code: roleCode,
    role_label: roleLabel,
    selection: "ONE",
    scope_kind: placement.scope_kind,
    placement_ids: [placement.placement_id],
    capabilities: [],
    placements: [placement],
    placement_id: placement.placement_id,
    scope_label: placement.scope_label,
    label: placement.label,
  };
}

/** One campus, ICT, where most of these tests assume the reader works. */
const OFFICER_KIBULI: ContextPlacementDto = {
  placement_id: 11,
  role_code: "ismp.action_officer",
  scope_kind: "CAMPUS",
  campus_id: 1,
  school_id: null,
  department_id: 1,
  role_label: "Action Officer",
  department: "ICT",
  campus: "Greenhill Kibuli",
  school: null,
  scope_label: "ICT · Greenhill Kibuli",
  label: "Action Officer · ICT · Greenhill Kibuli",
  is_default: true,
};

const OFFICER_KANSANGA: ContextPlacementDto = {
  ...OFFICER_KIBULI,
  placement_id: 12,
  campus_id: 2,
  campus: "Greenhill International",
  scope_label: "ICT · Greenhill International",
  label: "Action Officer · ICT · Greenhill International",
  is_default: false,
};

const SUPERVISOR_DEPARTMENT: ContextPlacementDto = {
  placement_id: 21,
  role_code: "ismp.department_supervisor",
  scope_kind: "DEPARTMENT",
  campus_id: null,
  school_id: null,
  department_id: 1,
  role_label: "Department Supervisor",
  department: "ICT",
  campus: null,
  school: null,
  scope_label: "ICT · All campuses",
  label: "Department Supervisor · ICT · All campuses",
  is_default: true,
};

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

  schools: {
    1: [
      { id: 1, name: "Greenhill Academy Nursery - Kibuli", campus: 1 },
      { id: 2, name: "Greenhill Academy Primary - Kibuli", campus: 1 },
      { id: 3, name: "Greenhill Academy Secondary - Kibuli", campus: 1 },
    ],
    2: [{ id: 4, name: "Greenhill International - Kansanga", campus: 2 }],
  } as Record<number, SchoolDto[]>,

  attachmentRules: FALLBACK_ATTACHMENT_RULES,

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

  /**
   * `GET /departments/<id>/subcategories/` — every subcategory of a
   * department, flattened, with the parent category on each row.
   */
  departmentSubcategories: {
    // The shape the live backend returns: the parent category is the department
    // itself ("ICT"); each row's own name is the subcategory ("Campus Outage").
    1: [
      {
        id: 100,
        name: "Campus Outage",
        priority: "P1",
        sla: "2-4 hours",
        description: "",
        category: 10,
        category_name: "ICT",
        department: 1,
        department_name: "ICT",
      },
      {
        id: 101,
        name: "Classroom Tech Failure",
        priority: "P2",
        sla: "4-8 hours",
        description: "",
        category: 10,
        category_name: "ICT",
        department: 1,
        department_name: "ICT",
      },
      {
        id: 102,
        name: "Critical Utility Breakdown",
        priority: "P1",
        sla: "2-4 hours",
        description: "",
        category: 10,
        category_name: "ICT",
        department: 1,
        department_name: "ICT",
      },
    ],
  } as Record<number, SubcategoryDto[]>,

  popularDepartments: [
    {
      id: 2,
      name: "Facilities Management",
      short_name: "Facilities",
      tagline: "Buildings, grounds and repairs",
      description: "Buildings",
    },
  ] as PopularDepartmentDto[],

  incidentTitleOptions: {
    100: [
      {
        id: 1,
        title:
          "Entire campus internet down, core switch failure, SIS/ERP down during exams/billing",
      },
    ],
    101: [
      {
        id: 2,
        title: "Smartboard, projector, or teacher PC offline during scheduled classes",
      },
    ],
    102: [
      {
        id: 3,
        title:
          "Total power outage, burst pipe flooding classrooms/labs, sewage backup",
      },
    ],
  } as Record<string, IncidentTitleOptionDto[]>,

  serviceCategories: [
    { id: 35, name: "Access Control", description: "Access and badges" },
  ],

  popularFaqs: [
    {
      id: 1,
      question: "How do I report an incident?",
      answer: "Open Report Incident and pick a subcategory.",
    },
  ] as GeneralFaqDto[],

  appInfo: {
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
    ],
  } as AppInfoDto,

  profile: {
    id: 1,
    username: "grace.nabwire",
    email: "grace.nabwire@greenhill.edu",
    full_name: "Grace Nabwire",
    phone: "+256 72 000 0000",
    role: "Staff",
    bio: "Front office coordinator at GreenHill Schools.",
    campus: 1,
    campus_name: "Greenhill Kibuli",
    department: 6,
    department_name: "Administration",
    avatar: "",
    initials: "GN",
    two_factor: false,
    login_alerts: true,
    notify_ticket_updates: true,
    notify_reminders: true,
    notify_announcements: true,
    notify_email_digest: false,
    theme: "light",
    reduce_motion: false,
    is_away: false,
    away_until: null,
    last_login_at: new Date().toISOString(),
    password_changed_at: new Date().toISOString(),
  } as ProfileDto,

  profileSessions: [
    {
      id: 1,
      device: "Chrome · Windows",
      network: "GreenHill Kibuli Campus network",
      is_current: true,
      last_active: new Date().toISOString(),
    },
  ] as UserSessionDto[],

  notifications: [
    {
      id: 1,
      kind: "announcement",
      title: "Welcome to the GreenHill service desk",
      message: "Report incidents and request services from here.",
      read: false,
      ticket_number: "",
      created_at: new Date().toISOString(),
    },
  ] as NotificationDto[],

  bin: {
    count: 0,
    results: [],
  } as BinTicketListDto,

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
    reporter_name: "Grace Nabwire",
    reporter_email: "grace.nabwire@greenhill.edu",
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
    reportedBy: "Grace Nabwire",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  } as TicketDto,

  /** `GET /incidents/history/` — paginated, newest first. */
  incidentHistory: {
    count: 1,
    next: null,
    previous: null,
    results: [
      {
        id: 1,
        ticket_number: "INC-TEST-1",
        title: "Projector will not power on",
        description: "The projector does not switch on.",
        category_name: "Classroom Tech Failure",
        subcategory_name: "Projector Failure",
        campus_name: "Greenhill Kibuli",
        location: "Classroom 2A",
        status: "IN_PROGRESS",
        priority: "P2",
        sla: "4-8 hours",
        required_by: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        reporter_name: "Grace Nabwire",
        reporter_email: "grace.nabwire@greenhill.edu",
        reporter_phone: "+256 72 000 0000",
        attachment_count: 0,
      },
    ],
  },

  /** `GET /service-requests/` — paginated, newest first. */
  serviceHistory: {
    count: 1,
    next: null,
    previous: null,
    results: [
      {
        ticketNumber: "SRV-TEST-1",
        service_name: "New ID Badge",
        createdAt: new Date().toISOString(),
        campus_name: "Greenhill Kibuli",
        status: "PENDING",
      },
    ],
  },

  /** `GET /service-requests/<ticket_number>/` — the full record. */
  serviceDetail: {
    ticketNumber: "SRV-TEST-1",
    title: "35",
    service_name: "New ID Badge",
    category: 35,
    category_name: "35",
    status: "IN_PROGRESS",
    description: "Replacement badge after a name change.",
    campus_name: "Greenhill Kibuli",
    service_location: "Administration block",
    urgency: "MEDIUM",
    reportedBy: "Grace Nabwire",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    attachment_count: 0,
    resolution: null,
  },

  /**
   * `GET /me/context/` with the context engine switched off, which is how a
   * deployment answers until `ISMP_PLACEMENTS_ENABLED` is turned on: one role,
   * nothing to switch to.
   */
  workContext: {
    operational: false,
    options: [],
    context: null,
    setup_required: false,
    pick_required: false,
    superseded: false,
    switchable: false,
  } as ContextBootstrapDto,

  /** `GET /me/context/` for an account holding two roles in three places. */
  multiRoleContext: {
    operational: true,
    options: [
      {
        role_code: "ismp.action_officer",
        role_label: "Action Officer",
        placements: [OFFICER_KIBULI, OFFICER_KANSANGA],
        supports_all: true,
        default_placement_id: 11,
      },
      {
        role_code: "ismp.department_supervisor",
        role_label: "Department Supervisor",
        placements: [SUPERVISOR_DEPARTMENT],
        supports_all: false,
        default_placement_id: 21,
      },
    ] as ContextOptionDto[],
    context: activeFor(
      "ismp.action_officer",
      "Action Officer",
      OFFICER_KIBULI
    ),
    setup_required: false,
    pick_required: false,
    superseded: false,
    switchable: true,
  } as ContextBootstrapDto,
};

function notFound(message: string) {
  return Object.assign(new Error(message), {
    isAxiosError: true,
    response: { status: 404, data: { error: message } },
  });
}

function httpFailure(status: number, message: string) {
  return Object.assign(new Error(message), {
    isAxiosError: true,
    response: { status, data: { detail: message } },
  });
}

/**
 * Payloads a single test may swap in without touching the shared fixtures.
 * Values are returned to the caller unchanged, so a test can describe a payload
 * field the shared fixture does not carry yet.
 */
export interface ApiMockOptions {
  /** Replaces the `GET /profile/` and `GET /profile/settings/` payloads. */
  profile?: unknown;
  /** Replaces public help/FAQ/attachment catalogue responses. */
  helpContent?: Record<string, HelpContentDto>;
  departmentFaqs?: DepartmentFaqsDto;
  popularFaqs?: GeneralFaqDto[];
  attachmentRules?: AttachmentRules;
    /** Files returned by GET /tickets/<number>/attachments/, keyed by ticket number. */
  ticketAttachments?: Record<string, unknown[]>;
  incidentHistory?: unknown;
  serviceHistory?: unknown;
  serviceDetail?: unknown;
  /** Replaces `GET /tickets/track/<ticketNumber>/` payloads, keyed by number. */
  track?: Record<string, unknown>;
  /** Replaces `POST /tickets/track/verify/` payloads, keyed by number. */
  verifyTrack?: Record<string, unknown>;
  /** `GET /incident-title-options/` rows, keyed by subcategory id. */
  incidentTitleOptions?: Record<string, IncidentTitleOptionDto[]>;
  /** Replaces the `GET /departments/` payload. */
  departments?: DepartmentDto[];
  /** Replaces the `GET /services/` payload. */
  services?: ServiceDto[];
  /** Replaces the `GET /service-categories/` payload. */
  serviceCategories?: ServiceCategoryDto[];
  /** `GET /service-categories/<id>/subcategories/` rows, keyed by category id. */
  serviceSubcategories?: Record<number, ServiceSubcategoryDto[]>;
  /** Replaces the `GET /campuses/` payload. */
  campuses?: CampusDto[];
  /** Replaces the `GET /campuses/<id>/schools/` payloads, keyed by campus id. */
  schools?: Record<number, SchoolDto[]>;
  /** `GET /certificates/` rows: the list the certificate pages and badges read. */
  certificates?: CertificateSummary[];
  /**
   * One certificate, when a test needs capabilities the summary cannot carry.
   * Otherwise the list row is fleshed out with the step that is waiting.
   */
  certificate?: StaffCertificate;
  /** Fails these exact GET urls with the given HTTP status. */
  failWith?: Record<string, number>;
  /** Replaces the `GET /me/context/` payload: what the account may work as. */
  context?: ContextBootstrapDto;
}

function historyRows(payload: unknown): { ticket_number?: string }[] {
  const results = (payload as { results?: { ticket_number?: string }[] } | null)
    ?.results;
  return Array.isArray(results) ? results : [];
}

/** The step a certificate is waiting for, read from its status. */
function awaitingStepFor(status: CertificateSummary["status"]) {
  if (status === "awaiting_supervisor") return "supervisor" as const;
  if (status === "awaiting_head") return "head" as const;
  if (status === "approved" || status === "returned_for_changes") return "" as const;
  return "officer" as const;
}

/** A list row fleshed out into the single-certificate payload. */
function certificateFromSummary(
  rows: CertificateSummary[],
  certificateNo: string
): StaffCertificate | undefined {
  const row = rows.find((entry) => entry.certificate_no === certificateNo);
  if (!row) return undefined;
  const step = awaitingStepFor(row.status);
  return {
    ...row,
    service_request_id: null,
    altered_notice: "",
    reopened_at: null,
    service_details: {
      department: row.department,
      campus: row.campus,
      location: "",
      nature_of_work: row.nature_of_work,
      requested_by: "",
      requested_on: null,
      work_started_at: null,
      work_completed_at: row.work_completed_at,
    },
    work_done: [],
    evidence_photo_count: 0,
    supervisor_review: { result: "", comment: "" },
    signatures: [],
    awaiting_step: step,
    officer: { id: null, name: row.officer_name },
    updated_at: null,
    content_hash: "",
    public_enabled: false,
    public_url: "",
    photos_url: "",
    // Whoever reads the mock holds the pen for the step that is waiting.
    can: {
      edit_work_done: false,
      sign_as_officer: step === "officer",
      sign_as_supervisor: step === "supervisor",
      sign_as_head: step === "head",
      return_for_changes: false,
      change_public_enabled: false,
    },
  };
}

/**
 * Replaces every network call the app makes with fixture data.
 * Call `vi.restoreAllMocks()` in `afterEach` to undo it.
 */
export function installApiMock(options: ApiMockOptions = {}) {
  const profile = options.profile ?? FIXTURES.profile;
  const incidentTitleOptions =
    options.incidentTitleOptions ?? FIXTURES.incidentTitleOptions;
  const services = options.services ?? FIXTURES.services;
  const campuses = options.campuses ?? FIXTURES.campuses;
  const schools = options.schools ?? FIXTURES.schools;
  const departmentFaqs = options.departmentFaqs ?? FIXTURES.faqs;
  const popularFaqs = options.popularFaqs ?? FIXTURES.popularFaqs;
  const helpContent = options.helpContent ?? FIXTURES.help;
  const attachmentRules = options.attachmentRules ?? FIXTURES.attachmentRules;
  const incidentHistory = options.incidentHistory ?? FIXTURES.incidentHistory;
  const serviceHistory = options.serviceHistory ?? FIXTURES.serviceHistory;
  const serviceDetail = options.serviceDetail ?? FIXTURES.serviceDetail;
  const workContext = options.context ?? FIXTURES.workContext;

  vi.spyOn(apiClient, "get").mockImplementation((async (
    url: string,
    config?: { params?: Record<string, unknown> }
  ) => {
    const failure = options.failWith?.[url];
    if (failure) throw httpFailure(failure, `GET ${url} failed with ${failure}`);
    if (url === "/departments/")
      return { data: options.departments ?? FIXTURES.departments };
    if (url === "/departments/popular/")
      return { data: FIXTURES.popularDepartments };
    if (url === "/campuses/") return { data: campuses };
    const schoolsMatch = url.match(/^\/campuses\/(\d+)\/schools\/$/);
    if (schoolsMatch) {
      const campusId = Number(schoolsMatch[1]);
      if (!schools[campusId]) {
        throw httpFailure(404, `GET ${url} failed with 404`);
      }
      return { data: schools[campusId] };
    }
    if (url === "/attachments/rules/") return { data: attachmentRules };
    if (url === "/faqs/") return { data: departmentFaqs };
    if (url === "/faqs/popular/") return { data: popularFaqs };
    if (url === "/app-info/") return { data: FIXTURES.appInfo };
    if (url === "/profile/") return { data: profile };
    // The account's own working context, which the header reads on every page.
    if (url === "/me/context/") return { data: workContext };
    if (url === "/auth/context/") return { data: workContext };
    if (url === "/profile/settings/") return { data: profile };
    if (url === "/profile/sessions/") return { data: FIXTURES.profileSessions };
    if (url === "/notifications/") return { data: FIXTURES.notifications };
    if (url === "/tickets/bin/") return { data: FIXTURES.bin };
    if (url === "/tickets/") return { data: FIXTURES.bin };
    const attachmentsMatch = url.match(/^\/tickets\/([^/]+)\/attachments\/$/);
    if (attachmentsMatch) {
      const number = decodeURIComponent(attachmentsMatch[1]);
      return {
        data: {
          ticket_number: number,
          attachments: options.ticketAttachments?.[number] ?? [],
        },
      };
    }
    if (url === "/categories/") return { data: FIXTURES.categories };
    if (url === "/service-categories/")
      return { data: options.serviceCategories ?? FIXTURES.serviceCategories };
    // Service subcategories of one service category.
    if (
      url.startsWith("/service-categories/") &&
      url.endsWith("/subcategories/")
    ) {
      const id = Number(url.split("/")[2]);
      return { data: options.serviceSubcategories?.[id] ?? [] };
    }

    // The "My Requests" page reads both history endpoints.
    if (url === "/incidents/history/") return { data: incidentHistory };
    if (url === "/service-requests/") return { data: serviceHistory };

    if (url.startsWith("/incidents/") && url !== "/incidents/history/") {
      const number = decodeURIComponent(url.split("/")[2]);
      const incident = historyRows(incidentHistory).find(
        (row) => row.ticket_number === number
      );
      if (!incident) throw notFound("Incident not found");
      return { data: incident };
    }

    if (url.startsWith("/service-requests/")) {
      const number = decodeURIComponent(url.split("/")[2]);
      if (number !== FIXTURES.serviceDetail.ticketNumber)
        throw notFound("Service request not found.");
      return { data: serviceDetail };
    }

    // Flattened department subcategories: /departments/<id>/subcategories/
    if (url.startsWith("/departments/") && url.endsWith("/subcategories/")) {
      const id = Number(url.split("/")[2]);
      return { data: FIXTURES.departmentSubcategories[id] ?? [] };
    }

    // Incident title options: /incident-title-options/?subcategory=<id>.
    // Explicit fixtures model the choices returned by the backend endpoint.
    if (url === "/incident-title-options/") {
      const id = String(config?.params?.subcategory);
      return { data: incidentTitleOptions[id] ?? [] };
    }

    if (url.startsWith("/categories/") && url.endsWith("/subcategories/")) {
      const id = Number(url.split("/")[2]);
      return { data: FIXTURES.subcategories[id] ?? [] };
    }

    if (url === "/services/") return { data: services };

    // Completion certificates: the list the pages and badges read, then one
    // certificate by number for the ticket panels and the certificate page.
    if (url === "/certificates/") {
      const rows = options.certificates ?? [];
      return {
        data: {
          count: rows.length,
          awaiting_my_signature: rows.filter((row) => !row.is_approved).length,
          results: rows,
        },
      };
    }
    const certificateMatch = url.match(/^\/certificates\/([^/]+)\/$/);
    if (certificateMatch) {
      const certificateNo = decodeURIComponent(certificateMatch[1]);
      const detail =
        options.certificate?.certificate_no === certificateNo
          ? options.certificate
          : certificateFromSummary(options.certificates ?? [], certificateNo);
      if (!detail) throw notFound("Certificate not found.");
      return { data: detail };
    }

    if (url.startsWith("/help/")) {
      const key = decodeURIComponent(url.split("/")[2]);
      const content = helpContent[key];
      if (!content) throw notFound("Help content not found.");
      return { data: content };
    }

    if (url.startsWith("/tickets/track/")) {
      const number = decodeURIComponent(url.split("/")[3]);
      const ticket = options.track?.[number] ?? FIXTURES.tickets[number];
      if (!ticket) throw notFound("Ticket not found");
      return { data: ticket };
    }

    throw new Error(`Unmocked API GET: ${url}`);
  }) as never);

  vi.spyOn(apiClient, "post").mockImplementation((async (
    url: string,
    body?: { ticket_number?: string }
  ) => {
    if (url === "/services/") return { data: FIXTURES.createdTicket };
    if (url === "/incidents/") return { data: FIXTURES.createdIncident };
    if (url === "/tickets/track/verify/") {
      const ticketNumber = body?.ticket_number ?? "";
      const ticket =
        options.verifyTrack?.[ticketNumber] ??
        options.track?.[ticketNumber] ??
        FIXTURES.tickets[ticketNumber];
      if (!ticket) throw httpFailure(403, "Could not verify those details.");
      const payload =
        ticket && typeof ticket === "object"
          ? (ticket as Record<string, unknown>)
          : {};
      return {
        data: {
          ...payload,
          stage_dates: payload.stage_dates ?? {
            open: null,
            in_progress: null,
            pending: null,
            pending_parts: null,
            resolved: null,
            closed: null,
          },
          updates: payload.updates ?? [],
        },
      };
    }
    if (url === "/notifications/read-all/") return { data: { updated: 1 } };
    if (url === "/notifications/clear/") return { data: undefined };
    if (url === "/profile/password/")
      return {
        data: {
          detail: "Password updated.",
          password_changed_at: new Date().toISOString(),
        },
      };
    if (url.startsWith("/notifications/")) return { data: FIXTURES.notifications[0] };
    if (url.startsWith("/tickets/")) return { data: FIXTURES.bin.results[0] };
    throw new Error(`Unmocked API POST: ${url}`);
  }) as never);

  vi.spyOn(apiClient, "patch").mockImplementation((async (
    url: string,
    body?: Record<string, unknown>
  ) => {
    // The real endpoints answer with the whole, already updated row, so the
    // patch is folded into the fixture. Without it an optimistic change would
    // be rolled back by the response.
    const updated = body ? { ...profile, ...body } : profile;
    if (url === "/profile/") return { data: updated };
    if (url === "/profile/settings/") return { data: updated };
    throw new Error(`Unmocked API PATCH: ${url}`);
  }) as never);

  vi.spyOn(apiClient, "put").mockImplementation((async (
    url: string,
    body?: { role_code?: string; placement_id?: number | null }
  ) => {
    if (url === "/me/context/") {
      const roleCode = body?.role_code ?? "";
      const option = workContext.options.find(
        (entry) => entry.role_code === roleCode
      );
      const placement =
        option?.placements.find(
          (entry) => entry.placement_id === body?.placement_id
        ) ??
        option?.placements.find(
          (entry) => entry.placement_id === option.default_placement_id
        );
      // The server refuses a role or place the account does not hold.
      if (!option || !placement) {
        throw httpFailure(403, "You cannot work as that role.");
      }
      return {
        data: {
          ...activeFor(roleCode, option.role_label, placement),
          header: "X-ISMP-Context",
          handle: `handle-${placement.placement_id}`,
        },
      };
    }
    throw new Error(`Unmocked API PUT: ${url}`);
  }) as never);

  vi.spyOn(apiClient, "delete").mockImplementation((async (url: string) => {
    if (url.startsWith("/profile/sessions/")) return { data: undefined };
    throw new Error(`Unmocked API DELETE: ${url}`);
  }) as never);
}
