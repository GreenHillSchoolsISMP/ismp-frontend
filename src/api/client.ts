import axios from "axios";

export type HealthResponse = {
  status: string;
};

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1",
  timeout: 10_000,
  headers: {
    Accept: "application/json",
  },
});

export async function getHealth(): Promise<HealthResponse> {
  const response = await apiClient.get<HealthResponse>("/health/");
  return response.data;
}

export interface ServiceRequestPayload {
  category: string;
  description: string;
  reportedBy: string;
  title?: string;
  urgency?: string;
  justification?: string;
  quantity?: number;
  requestedDate?: string;
  accessRequirements?: string;
  specifications?: string;
  campus?: string;
  location?: string;
}

export interface ServiceTicketResponse {
  id?: number;
  ticketNumber: string;
  ticket_type?: string;
  status: string;
  category: string;
  description: string;
  reportedBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export async function submitServiceRequest(
  payload: ServiceRequestPayload
): Promise<ServiceTicketResponse> {
  const response = await apiClient.post<ServiceTicketResponse>("/services/", {
    category: payload.category,
    description: payload.description,
    reportedBy: payload.reportedBy || "Staff / Student User",
  });
  return response.data;
}