import { apiClient } from "./client";
import type {
  CampusDto,
  CategoryDto,
  DepartmentDto,
  DepartmentFaqsDto,
  HelpContentDto,
  IncidentDto,
  IncidentSubmission,
  ServiceDto,
  ServiceRequestSubmission,
  SubcategoryDto,
  TicketDto,
  TrackTicketDto,
} from "./types";

/**
 * Typed wrappers around every backend endpoint the app relies on.
 * Import these instead of touching `apiClient` directly.
 */

export async function fetchDepartments(): Promise<DepartmentDto[]> {
  const { data } = await apiClient.get<DepartmentDto[]>("/departments/");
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

function incidentFormData(payload: IncidentSubmission): FormData {
  const form = new FormData();
  form.append("department", String(payload.department));
  form.append("category", String(payload.category));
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

  for (const file of payload.attachments ?? []) {
    form.append("attachments", file);
  }

  return form;
}

export async function submitIncident(
  payload: IncidentSubmission
): Promise<IncidentDto> {
  const { data } = await apiClient.post<IncidentDto>(
    "/incidents/",
    incidentFormData(payload),
    { headers: { "Content-Type": "multipart/form-data" } }
  );
  return data;
}

export async function submitServiceRequest(
  payload: ServiceRequestSubmission
): Promise<TicketDto> {
  const { data } = await apiClient.post<TicketDto>("/services/", payload);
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

export async function fetchDepartmentFaqs(): Promise<DepartmentFaqsDto> {
  const { data } = await apiClient.get<DepartmentFaqsDto>("/faqs/");
  return data;
}
