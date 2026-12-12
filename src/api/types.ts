/**
 * Data transfer objects mirroring the Django REST Framework serializers.
 * Keep these in sync with `ismp-backend/ismp/serializers.py`.
 */

export interface DepartmentDto {
  id: number;
  name: string;
  description: string;
  short_name: string;
  tagline: string;
  about: string;
  image?: string | null;
  image_url?: string | null;
  /** Whether the department's card is offered in the incident flow. */
  offers_incidents?: boolean;
  /** Whether the department's card is offered in the service request flow. */
  offers_services?: boolean;
}

export interface DepartmentPayload {
  name: string;
  description: string;
  short_name: string;
  tagline: string;
  about: string;
  offers_incidents?: boolean;
  offers_services?: boolean;
}

export interface ServiceCategoryDto {
  id: number;
  name: string;
  description: string;
  /** The department that owns this service category. */
  department?: number | null;
}

/** A row of `GET /api/v1/service-categories/<id>/subcategories/`. */
export interface ServiceSubcategoryDto {
  id: number;
  name: string;
  /** The service category this subcategory belongs to. */
  service_category: number;
}

export interface CategoryDto {
  id: number;
  name: string;
  description: string;
  department: number | null;
  department_name: string | null;
}

export interface SubcategoryDto {
  id: number;
  name: string;
  priority: "P1" | "P2" | "P3" | "P4" | string;
  sla: string;
  description: string;
  /** Parent category id. Returned by `GET /departments/<id>/subcategories/`. */
  category?: number;
  category_name?: string;
  /** Department id inherited from the parent category. */
  department?: number | null;
  department_name?: string | null;
  /** False for a retired subcategory (hidden from new reports). */
  is_active?: boolean;
}

/**
 * A row of `GET /api/v1/incident-title-options/?subcategory=<id>`: one of the
 * incident titles offered under a subcategory. The backend field holding the
 * text is not fixed here, so readers go through `incidentTitleText()`.
 */
export interface IncidentTitleOptionDto {
  id: number;
  title?: string;
  name?: string;
  label?: string;
  subcategory?: number;
}

/**
 * A row of `GET /api/v1/service-title-options/?service=<id>`: one of the
 * titles offered under a service. "Other" is added by the form, not the API.
 */
export interface ServiceTitleOptionDto {
  id: number;
  title: string;
}

export interface CampusDto {
  id: number;
  name: string;
  location: string;
}

/** A row of `GET /api/v1/campuses/<id>/schools/`. */
export interface SchoolDto {
  id: number;
  name: string;
  campus: number;
}

export interface ServiceDto {
  id: number;
  name: string;
  description: string;
  category: number;
  category_name: string;
  department: number;
  department_name: string;
  approval_person: string;
  fulfilment_target: string;
  /** How far ahead the request must be made, e.g. "5 business days". May be empty. */
  advance_notice?: string;
  requirements: string;
  eligibility: string;
  requires_purchase: boolean;
  /** What the officer checks before approving: their own calendar, a quantity in stock, or an item's calendar. */
  fulfilment_kind?: 'task' | 'stock' | 'booking';
  /** The service subcategory this service sits under (null when ungrouped). */
  service_subcategory?: number | null;
  service_subcategory_name?: string | null;
  /** The questions the request form asks for this service. */
  form_fields?: unknown;
  is_active?: boolean;
}

/**
 * Bodies accepted by the admin catalogue endpoints. `POST` creates a row,
 * `PATCH` edits one; every field except the ones marked required is optional
 * so an edit can send only what changed.
 */

/** `POST`/`PATCH /api/v1/categories/` — incident category. */
export interface CategoryPayload {
  name: string;
  description?: string;
  department: number | null;
}

/** `POST`/`PATCH /api/v1/subcategories/` — child of an incident category. */
export interface SubcategoryPayload {
  name: string;
  category: number;
  priority: string;
  sla?: string;
  description?: string;
  is_active?: boolean;
}

/** `POST`/`PATCH /api/v1/service-categories/`. */
export interface ServiceCategoryPayload {
  name: string;
  description?: string;
  /** The department the service category belongs to. */
  department?: number | null;
}

/** `POST`/`PATCH /api/v1/services/` — child of a service category. */
export interface ServicePayload {
  name: string;
  description?: string;
  category: number;
  department: number;
  approval_person?: string;
  fulfilment_target?: string;
  advance_notice?: string;
  requirements?: string;
  eligibility?: string;
  requires_purchase?: boolean;
  fulfilment_kind?: 'task' | 'stock' | 'booking';
  /** The service subcategory this service sits under. */
  service_subcategory?: number | null;
  /** False hides the service from the request form. */
  is_active?: boolean;
  /** The questions the request form asks for this service. */
  form_fields?: unknown[];
}

/**
 * A title as the admin sees it, hidden ones included
 * (`GET /incident-title-options/?include_inactive=true`).
 */
export interface IncidentTitleAdminDto {
  id: number;
  title: string;
  subcategory: number;
  sort_order: number;
  is_active: boolean;
}

/** The same for a service (`GET /service-title-options/`). */
export interface ServiceTitleAdminDto {
  id: number;
  title: string;
  service: number;
  sort_order: number;
  is_active: boolean;
}

export type IncidentStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "PENDING"
  | "RESOLVED"
  | "CLOSED";

export interface IncidentDto {
  id: number;
  department: number;
  department_name: string;
  category: number;
  category_name: string;
  subcategory: number;
  subcategory_name: string;
  campus: number;
  campus_name: string;
  school?: number | null;
  school_name?: string | null;
  reporter_name: string;
  reporter_email: string;
  reporter_phone: string;
  title: string;
  location: string;
  required_by: string | null;
  description: string;
  priority: string;
  sla: string;
  ticket_number: string;
  status: IncidentStatus | string;
  created_at: string;
  attachment_count: number;
}

export interface TicketDto {
  id: number;
  ticketNumber: string;
  ticket_type: "INCIDENT" | "SERVICE";
  status: string;
  service: number | null;
  category: string;
  school?: number | null;
  school_name?: string | null;
  description: string;
  reportedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrackTicketDto {
  ticket_number: string;
  title: string;
  status: IncidentStatus | string;
  progress_message: string;
  priority: string;
  sla: string;
  department_name: string | null;
  category_name: string;
  campus_name: string;
  school?: number | null;
  school_name?: string | null;
  last_updated: string;
}

export interface HelpSectionDto {
  heading: string;
  text: string;
}

export interface HelpContentDto {
  title: string;
  text: string;
  sections: HelpSectionDto[];
}

export interface DepartmentFaqDto {
  question: string;
  answer: string;
}

/** Map of department name -> list of FAQs. */
export type DepartmentFaqsDto = Record<string, DepartmentFaqDto[]>;

/** Payload used by the reporting form when submitting an incident. */
export interface IncidentSubmission {
  department: number;
  /**
   * Optional: the backend derives the category (and the department) from the
   * chosen subcategory, so the form no longer asks for one separately.
   */
  category?: number;
  subcategory: number;
  campus: number;
  /** School id from the selected campus, when the requester chooses one. */
  school?: number;
  title: string;
  location: string;
  description: string;
  reporter_name?: string;
  reporter_email?: string;
  reporter_phone?: string;
  /** Only the public page asks; the backend stores it as `reporter_role`. */
  reporter_role?: string;
  is_anonymous?: boolean;
  consent_given?: boolean;
  /** Spam trap: the public page always sends it empty. */
  website?: string;
  /** A map pin; the backend takes both numbers or neither. */
  latitude?: number;
  longitude?: number;
  attachments?: File[];
}

/** Payload used by the reporting form when submitting a service request. */
export interface ServiceRequestSubmission {
  /** A listed service. Left out when the requester typed their own. */
  service?: number;
  /** The service the requester typed when none was listed ("Other"). */
  service_other?: string;
  /** The service subcategory the request was chosen under, if any. */
  service_subcategory?: number;
  /** The responsible department; the backend needs it for an "Other" service. */
  department?: number;
  category?: number;
  campus: number;
  /** School id from the selected campus, when the requester chooses one. */
  school?: number;
  title: string;
  /** Service requests no longer ask for a location. */
  service_location?: string;
  required_by?: string;
  description: string;
  attachments?: File[];
  service_details?: Record<
    string,
    string | number | boolean | (string | number | boolean)[] | null
  >;
}

/* ------------------------------------------------------------------ */
/* Profile, settings, sessions, notifications and system information    */
/* ------------------------------------------------------------------ */

export type UserRole =
  | "Staff"
  | "Teacher"
  | "Student"
  | "Parent"
  | "Administrator";

export type ThemeChoice = "light" | "dark";

/** `GET /api/v1/profile/` — identity, security facts and preferences. */
export interface ProfileDto {
  id: number;
  username: string;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole | string;
  bio: string;
  campus: number | null;
  campus_name: string | null;
  department: number | null;
  department_name: string | null;
  avatar: string;
  initials: string;
  two_factor: boolean;
  login_alerts: boolean;
  notify_ticket_updates: boolean;
  notify_reminders: boolean;
  notify_announcements: boolean;
  notify_email_digest: boolean;
  theme: ThemeChoice | string;
  reduce_motion: boolean;
  /** A signing officer is away, so a backup signs in their place. */
  is_away: boolean;
  /** The day they are back, "YYYY-MM-DD", when they named one. */
  away_until: string | null;
  last_login_at: string | null;
  password_changed_at: string | null;
}

/** Body accepted by `PATCH /api/v1/profile/`. Every field is optional. */
export interface ProfileUpdate {
  full_name?: string;
  phone?: string;
  role?: string;
  bio?: string;
  avatar?: string;
  campus?: number | null;
  department?: number | null;
  username?: string;
  email?: string;
}

/** Body accepted by `PATCH /api/v1/profile/settings/`. */
export interface SettingsUpdate {
  notify_ticket_updates?: boolean;
  notify_reminders?: boolean;
  notify_announcements?: boolean;
  notify_email_digest?: boolean;
  two_factor?: boolean;
  login_alerts?: boolean;
  theme?: ThemeChoice;
  reduce_motion?: boolean;
  is_away?: boolean;
  away_until?: string | null;
}

/** Body accepted by `POST /api/v1/profile/password/`. */
export interface PasswordChange {
  current_password?: string;
  new_password: string;
  confirm_password?: string;
}

export interface PasswordChangeResult {
  detail: string;
  password_changed_at: string;
}

/** `GET /api/v1/profile/sessions/` */
export interface UserSessionDto {
  id: number;
  device: string;
  network: string;
  is_current: boolean;
  last_active: string;
}

/** `GET /api/v1/notifications/` */
export interface NotificationDto {
  id: number;
  kind: "ticket" | "reminder" | "announcement" | string;
  title: string;
  message: string;
  read: boolean;
  ticket_number: string;
  created_at: string;
}

/** `GET /api/v1/app-info/` — version, support details and legal links. */
export interface LegalLinkDto {
  label: string;
  description: string;
  url: string;
  icon: string;
}

export interface AppInfoDto {
  application: string;
  version: string;
  build: string;
  environment: string;
  support_email: string;
  links: LegalLinkDto[];
}

export interface GeneralFaqDto {
  id: number;
  question: string;
  answer: string;
}

export interface PopularDepartmentDto {
  id: number;
  name: string;
  short_name: string;
  tagline: string;
  description: string;
}

/** An entry returned by `GET /api/v1/tickets/bin/`. */
export interface BinTicketDto {
  id: string;
  kind: "incident" | "service";
  categoryId: string;
  categoryName: string;
  title: string | number;
  service_name?: string;
  service?: string | number | null;
  subcategory: string;
  location?: string;
  service_location?: string;
  description: string;
  campus: string | number;
  campus_name?: string;
  school?: string | number | null;
  school_name?: string | null;
  required_by?: string | null;
  status: string;
  createdAt: string;
  /** `null` for live tickets — only the bin carries a removal timestamp. */
  deletedAt: string | null;
}

export interface BinTicketListDto {
  count: number;
  results: BinTicketDto[];
}

/** The only two bin transitions the API accepts. Nothing deletes for good. */
export type BinAction = "delete" | "restore";

export interface BinActionDto {
  ticket_number: string;
  action: BinAction;
}

export interface BinActionResultDto {
  id: string | number;
  ticket_number: string;
  deleted_at: string | null;
  restored: boolean;
}

/**
 * Body returned after resolving a ticket.
 * PLACEHOLDER CONTRACT: confirm against the backend resolve endpoint.
 */
export interface ResolveTicketResultDto {
  ticket_number: string;
  kind: string;
  status: IncidentStatus | string;
  status_label: string;
  resolution_summary: string;
  resolved_at: string | null;
  last_updated: string;
}

/** Any error body the bin endpoints can return. */
export interface DetailDto {
  detail: string;
}

/**
 * One place a role may be worked in, as `GET /api/v1/me/context/` names it.
 *
 * The names are already resolved by the server — `label` is the whole line a
 * person reads ("Department Head · ICT · Kibuli Campus") and `scope_label` is
 * the place alone — so the header never has to join three tables to draw one
 * line of text.
 */
export interface ContextPlacementDto {
  placement_id: number;
  role_code: string;
  /** "ORGANISATION" | "DEPARTMENT" | "SCHOOL" | "CAMPUS" */
  scope_kind: string;
  campus_id: number | null;
  school_id: number | null;
  department_id: number | null;
  role_label: string;
  department: string | null;
  campus: string | null;
  school: string | null;
  scope_label: string;
  label: string;
  is_default: boolean;
}

/** Every placement a role is held for, so a picker can group them. */
export interface ContextOptionDto {
  role_code: string;
  role_label: string;
  placements: ContextPlacementDto[];
  /** Several placements, so "all of them at once" is a real choice. */
  supports_all: boolean;
  default_placement_id: number | null;
}

/** The role and place the account is working as, with what it may do there. */
export interface ActiveContextDto {
  role_code: string;
  role_label: string;
  /** "ONE" for a single placement, "ALL" for the role across several. */
  selection: "ONE" | "ALL";
  scope_kind: string;
  placement_ids: number[];
  capabilities: string[];
  placements: ContextPlacementDto[];
  /** Present for a single placement: the row to mark as active. */
  placement_id?: number;
  scope_label: string;
  label: string;
}

/** `GET /api/v1/me/context/`: the picture the switcher is drawn from. */
export interface ContextBootstrapDto {
  /** False when the deployment does not run the context engine. */
  operational: boolean;
  options: ContextOptionDto[];
  context: ActiveContextDto | null;
  /** Signed in with nothing assigned: an administrator must place them. */
  setup_required: boolean;
  /** There is a choice to make and none has been made. */
  pick_required: boolean;
  /** The context this tab was working as is no longer live. */
  superseded: boolean;
  /** More than one assignment, so switching is worth offering. */
  switchable: boolean;
}

/**
 * The answer to a switch: the active context, plus the one-time handle and the
 * header it has to travel in. The handle is never sent again by the server.
 */
export interface ContextSwitchDto extends ActiveContextDto {
  header: string;
  handle: string;
}

/**
 * `GET /api/v1/tickets/` returns the same row shape as the bin, so my tickets
 * reuse `BinTicketDto` (whose `deletedAt` is `null` for live tickets).
 */
export interface MyTicketListDto {
  count: number;
  results: BinTicketDto[];
}