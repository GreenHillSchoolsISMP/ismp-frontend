import { apiClient } from "./client";
import type {
  AppInfoDto,
  BinAction,
  BinActionResultDto,
  BinTicketListDto,
  CampusDto,
  CategoryDto,
  DepartmentDto,
  DepartmentPayload,
  DepartmentFaqsDto,
  GeneralFaqDto,
  HelpContentDto,
  IncidentDto,
  IncidentSubmission,
  IncidentTitleOptionDto,
  MyTicketListDto,
  NotificationDto,
  PasswordChange,
  PasswordChangeResult,
  PopularDepartmentDto,
  ResolveTicketResultDto,
  ProfileDto,
  ProfileUpdate,
  ServiceCategoryDto,
  ServiceSubcategoryDto,
  ServiceDto,
  ServiceRequestSubmission,
  ServiceTitleOptionDto,
  SettingsUpdate,
  SubcategoryDto,
  TicketDto,
  TrackTicketDto,
  UserSessionDto,
  CategoryPayload,
  ServiceCategoryPayload,
  ServicePayload,
  SubcategoryPayload,
} from "./types";

/**
 * Typed wrappers around every backend endpoint the app relies on.
 * Import these instead of touching `apiClient` directly.
 */

export async function fetchDepartments(): Promise<DepartmentDto[]> {
  const { data } = await apiClient.get<DepartmentDto[]>("/departments/");
  return data;
}

export async function fetchDepartment(
  id: string | number
): Promise<DepartmentDto> {
  const { data } = await apiClient.get<DepartmentDto>(
    `/departments/${encodeURIComponent(String(id))}/`
  );
  return data;
}

/** `POST /api/v1/departments/` — create a department for the catalogue. */
export async function createDepartment(
  payload: DepartmentPayload,
  image?: File
): Promise<DepartmentDto> {
  if (image) {
    const formData = new FormData();
    Object.entries(payload).forEach(([key, value]) => {
      formData.append(key, value);
    });
    formData.append("image", image);
    const { data } = await apiClient.post<DepartmentDto>(
      "/departments/",
      formData
    );
    return data;
  }

  const { data } = await apiClient.post<DepartmentDto>(
    "/departments/",
    payload
  );
  return data;
}

export async function fetchServiceCategories(
  search?: string
): Promise<ServiceCategoryDto[]> {
  const { data } = await apiClient.get<ServiceCategoryDto[]>(
    "/service-categories/",
    { params: search ? { search } : undefined }
  );
  return data;
}

/**
 * `GET /api/v1/service-categories/<id>/subcategories/` — the subcategories of
 * one service category that still have an active service.
 */
export async function fetchServiceSubcategories(
  categoryId: string | number
): Promise<ServiceSubcategoryDto[]> {
  const { data } = await apiClient.get<ServiceSubcategoryDto[]>(
    `/service-categories/${encodeURIComponent(String(categoryId))}/subcategories/`
  );
  return data;
}

export async function fetchCampuses(): Promise<CampusDto[]> {
  const { data } = await apiClient.get<CampusDto[]>("/campuses/");
  return data;
}

export async function fetchCategories(
  departmentId?: string | number
): Promise<CategoryDto[]> {
  const { data } = await apiClient.get<CategoryDto[]>("/categories/", {
    params: departmentId ? { department: departmentId } : undefined,
  });
  return data;
}

export async function fetchSubcategories(
  categoryId: string | number
): Promise<SubcategoryDto[]> {
  const { data } = await apiClient.get<SubcategoryDto[]>(
    `/categories/${categoryId}/subcategories/`
  );
  return data;
}

export async function fetchServices(
  departmentId?: string | number
): Promise<ServiceDto[]> {
  const { data } = await apiClient.get<ServiceDto[]>("/services/", {
    params: departmentId ? { department: departmentId } : undefined,
  });
  return data;
}

/**
 * Every subcategory that belongs to a department, flattened across its
 * categories. The report form shows these in a single dropdown and reads the
 * `category` field of the chosen row to know its parent.
 */
export async function fetchDepartmentSubcategories(
  departmentId: string | number
): Promise<SubcategoryDto[]> {
  const { data } = await apiClient.get<SubcategoryDto[]>(
    `/departments/${encodeURIComponent(String(departmentId))}/subcategories/`
  );
  return data;
}

/**
 * `GET /api/v1/incident-title-options/?subcategory=<id>` — the incident titles
 * offered under one subcategory. The API may answer with a plain array or a
 * paginated `{ results: [...] }` envelope; both are returned as an array.
 */
export async function fetchIncidentTitleOptions(
  subcategoryId: string | number
): Promise<IncidentTitleOptionDto[]> {
  const { data } = await apiClient.get<
    IncidentTitleOptionDto[] | { results?: IncidentTitleOptionDto[] }
  >("/incident-title-options/", { params: { subcategory: subcategoryId } });
  return Array.isArray(data) ? data : (data.results ?? []);
}

/** The display text of an incident title option, whatever field carries it. */
export function incidentTitleText(option: IncidentTitleOptionDto): string {
  return (option.title ?? option.name ?? option.label ?? "").trim();
}

/**
 * `GET /api/v1/service-title-options/?service=<id>` — the titles offered under
 * one service. Mirrors the incident version; the API may answer with a plain
 * array or a paginated `{ results: [...] }` envelope.
 */
export async function fetchServiceTitleOptions(
  serviceId: string | number
): Promise<ServiceTitleOptionDto[]> {
  const { data } = await apiClient.get<
    ServiceTitleOptionDto[] | { results?: ServiceTitleOptionDto[] }
  >("/service-title-options/", { params: { service: serviceId } });
  return Array.isArray(data) ? data : (data.results ?? []);
}

/* ------------------------------------------------------------------ */
/* Admin catalogue writes                                             */
/* ------------------------------------------------------------------ */

/** `POST /api/v1/categories/` — incident category. */
export async function createCategory(
  payload: CategoryPayload
): Promise<CategoryDto> {
  const { data } = await apiClient.post<CategoryDto>("/categories/", payload);
  return data;
}

/** `PATCH /api/v1/categories/<id>/`. */
export async function updateCategory(
  id: number,
  payload: Partial<CategoryPayload>
): Promise<CategoryDto> {
  const { data } = await apiClient.patch<CategoryDto>(
    `/categories/${id}/`,
    payload
  );
  return data;
}

/** `POST /api/v1/subcategories/` — child of an incident category. */
export async function createSubcategory(
  payload: SubcategoryPayload
): Promise<SubcategoryDto> {
  const { data } = await apiClient.post<SubcategoryDto>(
    "/subcategories/",
    payload
  );
  return data;
}

/** `PATCH /api/v1/subcategories/<id>/`. */
export async function updateSubcategory(
  id: number,
  payload: Partial<SubcategoryPayload>
): Promise<SubcategoryDto> {
  const { data } = await apiClient.patch<SubcategoryDto>(
    `/subcategories/${id}/`,
    payload
  );
  return data;
}

/** `POST /api/v1/service-categories/`. */
export async function createServiceCategory(
  payload: ServiceCategoryPayload
): Promise<ServiceCategoryDto> {
  const { data } = await apiClient.post<ServiceCategoryDto>(
    "/service-categories/",
    payload
  );
  return data;
}

/** `PATCH /api/v1/service-categories/<id>/`. */
export async function updateServiceCategory(
  id: number,
  payload: Partial<ServiceCategoryPayload>
): Promise<ServiceCategoryDto> {
  const { data } = await apiClient.patch<ServiceCategoryDto>(
    `/service-categories/${id}/`,
    payload
  );
  return data;
}

/** `POST /api/v1/services/` — child of a service category. */
export async function createService(
  payload: ServicePayload
): Promise<ServiceDto> {
  const { data } = await apiClient.post<ServiceDto>("/services/", payload);
  return data;
}

/** `PATCH /api/v1/services/<id>/`. */
export async function updateService(
  id: number,
  payload: Partial<ServicePayload>
): Promise<ServiceDto> {
  const { data } = await apiClient.patch<ServiceDto>(
    `/services/${id}/`,
    payload
  );
  return data;
}

function incidentFormData(payload: IncidentSubmission): FormData {
  const form = new FormData();
  form.append("department", String(payload.department));
  // Only sent when the caller knows the parent category; the backend derives
  // it from the subcategory otherwise.
  if (payload.category !== undefined && payload.category !== null) {
    form.append("category", String(payload.category));
  }
  form.append("subcategory", String(payload.subcategory));
  form.append("campus", String(payload.campus));
  form.append("title", payload.title);
  form.append("location", payload.location);
  form.append("description", payload.description);

  if (payload.reporter_name) form.append("reporter_name", payload.reporter_name);
  if (payload.reporter_email)
    form.append("reporter_email", payload.reporter_email);
  if (payload.reporter_phone)
    form.append("reporter_phone", payload.reporter_phone);
  if (payload.reporter_role) form.append("reporter_role", payload.reporter_role);
  if (payload.is_anonymous !== undefined) {
    form.append("is_anonymous", payload.is_anonymous ? "true" : "false");
  }
  if (payload.consent_given !== undefined) {
    form.append("consent_given", payload.consent_given ? "true" : "false");
  }
  // A person never sees the honeypot, so it travels empty on every report.
  if (payload.website !== undefined) form.append("website", payload.website);
  if (payload.latitude !== undefined && payload.longitude !== undefined) {
    form.append("latitude", String(payload.latitude));
    form.append("longitude", String(payload.longitude));
  }

  for (const file of payload.attachments ?? []) {
    form.append("attachments", file);
  }

  return form;
}

/**
 * Reports and requests carry photos or files, which take far longer to send on
 * a phone than the 15 s that suits a plain lookup. Cutting the upload off at
 * 15 s showed "Could not reach the server" to people whose report was fine.
 */
export const UPLOAD_TIMEOUT_MS = 120_000;

export async function submitIncident(
  payload: IncidentSubmission
): Promise<IncidentDto> {
  const { data } = await apiClient.post<IncidentDto>(
    "/incidents/",
    incidentFormData(payload),
    {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: UPLOAD_TIMEOUT_MS,
    }
  );
  return data;
}

/**
 * The same report sent through the public route, which is the one that applies
 * the public rules: consent, the honeypot, and rate limiting.
 * Only the public reporting page uses it.
 */
export async function submitPublicIncident(
  payload: IncidentSubmission
): Promise<IncidentDto> {
  const { data } = await apiClient.post<IncidentDto>(
    "/public/incidents/",
    incidentFormData(payload),
    {
      headers: { "Content-Type": "multipart/form-data" },
      // Photos and documents travel with the report, and the server may be
      // waking up: far longer than the 15 s that suits a plain lookup.
      timeout: UPLOAD_TIMEOUT_MS,
    }
  );
  return data;
}

export async function submitServiceRequest(
  payload: ServiceRequestSubmission
): Promise<TicketDto> {
  const form = new FormData();
  // A listed service sends its id; a typed one sends only its name.
  if (payload.service !== undefined) {
    form.append("service", String(payload.service));
  }
  if (payload.service_other) {
    form.append("service_other", payload.service_other);
  }
  if (payload.service_subcategory !== undefined) {
    form.append("service_subcategory", String(payload.service_subcategory));
  }
  if (payload.department !== undefined) {
    form.append("department", String(payload.department));
  }
  if (payload.category !== undefined) {
    form.append("category", String(payload.category));
  }
  form.append("campus", String(payload.campus));
  form.append("title", payload.title);
  // Service requests no longer carry a location; only send one if given.
  if (payload.service_location) {
    form.append("service_location", payload.service_location);
  }
  if (payload.required_by) form.append("required_by", payload.required_by);
  form.append("description", payload.description);
  if (payload.service_details !== undefined) {
    form.append("service_details", JSON.stringify(payload.service_details));
  }
  for (const file of payload.attachments ?? []) {
    form.append("attachments", file);
  }

  const { data } = await apiClient.post<TicketDto>(
    "/services/",
    form,
    {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: UPLOAD_TIMEOUT_MS,
    }
  );
  return data;
}

export async function trackTicket(
  ticketNumber: string
): Promise<TrackTicketDto> {
  const { data } = await apiClient.get<TrackTicketDto>(
    `/tickets/track/${encodeURIComponent(ticketNumber)}/`
  );
  return data;
}

export async function fetchHelpContent(key: string): Promise<HelpContentDto> {
  const { data } = await apiClient.get<HelpContentDto>(
    `/help/${encodeURIComponent(key)}/`
  );
  return data;
}

export async function fetchAllHelpContent(): Promise<
  Record<string, HelpContentDto>
> {
  const { data } = await apiClient.get<Record<string, HelpContentDto>>(
    "/help/"
  );
  return data;
}

export async function fetchDepartmentFaqs(): Promise<DepartmentFaqsDto> {
  const { data } = await apiClient.get<DepartmentFaqsDto>("/faqs/");
  return data;
}

/** The general/popular FAQs that are not tied to one department. */
export async function fetchPopularFaqs(): Promise<GeneralFaqDto[]> {
  const { data } = await apiClient.get<GeneralFaqDto[]>("/faqs/popular/");
  return data;
}

export interface GeneralFaqPayload {
  question: string;
  answer: string;
  department: number;
}

/** `POST /api/v1/faq-admin/` — create an FAQ for the selected department. */
export async function createGeneralFaq(
  payload: GeneralFaqPayload
): Promise<GeneralFaqDto> {
  const { data } = await apiClient.post<GeneralFaqDto>("/faq-admin/", payload);
  return data;
}

/** `GET /api/v1/faq-admin/<id>/` — read one FAQ for editing. */
export async function fetchAdminFaq(id: number): Promise<GeneralFaqDto> {
  const { data } = await apiClient.get<GeneralFaqDto>(
    `/faq-admin/${encodeURIComponent(String(id))}/`
  );
  return data;
}

/** `PATCH /api/v1/faq-admin/<id>/` — update a general FAQ. */
export async function updateGeneralFaq(
  id: number,
  payload: Partial<GeneralFaqPayload>
): Promise<GeneralFaqDto> {
  const { data } = await apiClient.patch<GeneralFaqDto>(
    `/faq-admin/${encodeURIComponent(String(id))}/`,
    payload
  );
  return data;
}

/** `DELETE /api/v1/faq-admin/<id>/` — delete a general FAQ. */
export async function deleteGeneralFaq(id: number): Promise<void> {
  await apiClient.delete(`/faq-admin/${encodeURIComponent(String(id))}/`);
}

export interface DepartmentFaqDto {
  id: number;
  department: number;
  department_name: string;
  question: string;
  answer: string;
  position: number;
  is_active: boolean;
}

export interface DepartmentFaqPayload {
  department: number;
  question: string;
  answer: string;
}

/** `GET /api/v1/faq-admin/?department=<id>` — a department's FAQs. */
export async function fetchDepartmentFaqsForAdmin(
  departmentId: number
): Promise<DepartmentFaqDto[]> {
  const { data } = await apiClient.get<
    DepartmentFaqDto[] | { results: DepartmentFaqDto[] }
  >("/faq-admin/", { params: { department: departmentId } });
  const rows = Array.isArray(data) ? data : data.results ?? [];
  // Deleting only deactivates a FAQ, so hide the inactive ones.
  return rows.filter((faq) => faq.is_active);
}

/** `POST /api/v1/faq-admin/` — add a FAQ to a department. */
export async function createDepartmentFaq(
  payload: DepartmentFaqPayload
): Promise<DepartmentFaqDto> {
  const { data } = await apiClient.post<DepartmentFaqDto>(
    "/faq-admin/",
    payload
  );
  return data;
}
/** Departments highlighted by the "Popular Category" row. */
export async function fetchPopularDepartments(): Promise<
  PopularDepartmentDto[]
> {
  const { data } = await apiClient.get<PopularDepartmentDto[]>(
    "/departments/popular/"
  );
  return data;
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export async function fetchProfile(signal?: AbortSignal): Promise<ProfileDto> {
  const { data } = await apiClient.get<ProfileDto>("/profile/", { signal });
  return data;
}

export async function updateProfile(
  patch: ProfileUpdate
): Promise<ProfileDto> {
  const { data } = await apiClient.patch<ProfileDto>("/profile/", patch);
  return data;
}

export async function updateProfileSettings(
  patch: SettingsUpdate
): Promise<ProfileDto> {
  const { data } = await apiClient.patch<ProfileDto>(
    "/profile/settings/",
    patch
  );
  return data;
}

/** `GET /profile/settings/` — the same payload, without writing anything. */
export async function fetchProfileSettings(): Promise<ProfileDto> {
  const { data } = await apiClient.get<ProfileDto>("/profile/settings/");
  return data;
}

export async function changePassword(
  payload: PasswordChange
): Promise<PasswordChangeResult> {
  const { data } = await apiClient.post<PasswordChangeResult>(
    "/profile/password/",
    payload
  );
  return data;
}

export async function fetchProfileSessions(
  signal?: AbortSignal
): Promise<UserSessionDto[]> {
  const { data } = await apiClient.get<UserSessionDto[]>("/profile/sessions/", {
    signal,
  });
  return data;
}

export async function revokeProfileSession(id: number): Promise<void> {
  await apiClient.delete(`/profile/sessions/${id}/`);
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

export async function fetchNotifications(): Promise<NotificationDto[]> {
  const { data } = await apiClient.get<NotificationDto[]>("/notifications/");
  return data;
}

export async function markNotificationRead(id: number): Promise<NotificationDto> {
  const { data } = await apiClient.post<NotificationDto>(
    `/notifications/${id}/read/`
  );
  return data;
}

export async function markAllNotificationsRead(): Promise<{ updated: number }> {
  const { data } = await apiClient.post<{ updated: number }>(
    "/notifications/read-all/"
  );
  return data;
}

export async function clearNotifications(): Promise<void> {
  await apiClient.post("/notifications/clear/");
}

/* ------------------------------------------------------------------ */
/* System information                                                  */
/* ------------------------------------------------------------------ */

export async function fetchAppInfo(): Promise<AppInfoDto> {
  const { data } = await apiClient.get<AppInfoDto>("/app-info/");
  return data;
}

/* ------------------------------------------------------------------ */
/* The bin (restore-only — nothing is ever permanently deleted)         */
/* ------------------------------------------------------------------ */

export async function fetchBinTickets(): Promise<BinTicketListDto> {
  const { data } = await apiClient.get<BinTicketListDto>("/tickets/bin/");
  return data;
}

export async function fetchMyTickets(
  includeBinned = false
): Promise<MyTicketListDto> {
  const { data } = await apiClient.get<MyTicketListDto>("/tickets/", {
    params: includeBinned ? { bin: 1 } : undefined,
  });
  return data;
}

/**
 * Move a ticket into the bin (`delete`) or pull it back out (`restore`).
 * There is no third option: the API refuses anything else on purpose.
 */
export async function setTicketBinState(
  ticketNumber: string,
  action: BinAction
): Promise<BinActionResultDto> {
  const { data } = await apiClient.post<BinActionResultDto>(
    `/tickets/${encodeURIComponent(ticketNumber)}/${action}/`
  );
  return data;
}
/**
 * Resolve a ticket (`PATCH /api/v1/technician/tickets/<n>/status/`).
 *
 * The backend requires a resolution summary when the status is RESOLVED.
 * Validation errors come back as field errors keyed by `resolution_summary`,
 * e.g. `{ resolution_summary: ["Enter a resolution summary before resolving ..."] }`;
 * use `toApiError` to read them.
 */
export async function resolveTicket(
  ticketNumber: string,
  resolutionSummary: string
): Promise<ResolveTicketResultDto> {
  const { data } = await apiClient.patch<ResolveTicketResultDto>(
    `/technician/tickets/${encodeURIComponent(ticketNumber)}/status/`,
    { status: "RESOLVED", resolution_summary: resolutionSummary }
  );
  return data;
}
export type OfficerApiStatus = "IN_PROGRESS" | "PENDING_PARTS" | "RESOLVED";

export interface UpdateTicketStatusPayload {
  status: OfficerApiStatus;
  resolution_summary?: string;
  hold_reason?: string;
}

/** `PATCH /api/v1/technician/tickets/<n>/status/` */
export async function updateTicketStatus(
  ticketNumber: string,
  payload: UpdateTicketStatusPayload
): Promise<ResolveTicketResultDto> {
  const { data } = await apiClient.patch<ResolveTicketResultDto>(
    `/technician/tickets/${encodeURIComponent(ticketNumber)}/status/`,
    payload
  );
  return data;
}