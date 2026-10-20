<<<<<<< HEAD
// import axios from "axios";

// export type HealthResponse = {
//   status: string;
// };

// export const apiClient = axios.create({
//   baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1",
//   timeout: 10_000,
//   headers: {
//     Accept: "application/json"
//   }
// });

// export async function getHealth(): Promise<HealthResponse> {
//   const response = await apiClient.get<HealthResponse>("/health/");
//   return response.data;
// }


import axios from "axios";
=======
import axios, { AxiosError } from "axios";
>>>>>>> 09261dacecf1abe175afb105b6dad35f1cf67c06

export type HealthResponse = {
  status: string;
};

<<<<<<< HEAD
// 1. ADDED THIS TYPE: Defines what a department item looks like coming from your backend database
export type DepartmentResponse = {
  id: string;
  name: string;
  shortName: string;
  tagline: string;
  image: string;
};

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "https://ismp-backend.onrender.com/api/v1/categories/",
  timeout: 60_000,
=======
/**
 * Single HTTP client for the GreenHill ISMP backend (Django REST Framework).
 *
 * Every piece of application data (departments, categories, subcategories,
 * campuses, services, tickets, help content and FAQs) is served by this API.
 * The frontend never reads catalogue data from local constants.
 */
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1",
  timeout: 15_000,
>>>>>>> 09261dacecf1abe175afb105b6dad35f1cf67c06
  headers: {
    Accept: "application/json",
  },
});

/** Normalised error shape the UI can rely on. */
export interface ApiError {
  status: number | null;
  /** Human readable message safe to show to the user. */
  message: string;
  /** Field level validation errors, if the backend returned any. */
  fields?: Record<string, string[]>;
  /** True when the request never reached the server (network / timeout). */
  offline: boolean;
}

function extractMessage(payload: unknown): string | undefined {
  if (!payload) return undefined;
  if (typeof payload === "string") return payload;

  if (typeof payload === "object") {
    const data = payload as Record<string, unknown>;
    if (typeof data.detail === "string") return data.detail;
    if (typeof data.error === "string") return data.error;

    // First field error, e.g. { title: ["This field is required."] }
    for (const value of Object.values(data)) {
      if (Array.isArray(value) && value.length > 0) {
        const first = value[0];
        if (typeof first === "string") return first;
      }
    }
  }
  return undefined;
}

/**
 * Convert any thrown value into an {@link ApiError}. Use this in catch
 * blocks so the UI can present a consistent message.
 */
export function toApiError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<unknown>;
    const status = axiosError.response?.status ?? null;
    const data = axiosError.response?.data;

    let fields: Record<string, string[]> | undefined;
    if (data && typeof data === "object" && !Array.isArray(data)) {
      fields = data as Record<string, string[]>;
    }

    return {
      status,
      offline: !axiosError.response,
      message:
        extractMessage(data) ??
        (axiosError.response
          ? `Request failed with status ${status}.`
          : "Could not reach the server. Check your connection and try again."),
      fields,
    };
  }

  return {
    status: null,
    offline: true,
    message:
      error instanceof Error
        ? error.message
        : "Something went wrong. Please try again.",
  };
}

export async function getHealth(): Promise<HealthResponse> {
  const response = await apiClient.get<HealthResponse>("/health/");
  return response.data;
}
<<<<<<< HEAD

// 2. ADDED THIS FUNCTION: Fetches the data array from your server
export async function getDepartments(): Promise<DepartmentResponse[]> {
  // If your endpoint is something like "/categories/" or "/incident-types/", replace "/categories/" below with that path string
  const response = await apiClient.get<DepartmentResponse[]>("/categories/"); 
  return response.data;
}
=======
>>>>>>> 09261dacecf1abe175afb105b6dad35f1cf67c06
