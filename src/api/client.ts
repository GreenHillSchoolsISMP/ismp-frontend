import axios, { AxiosError } from "axios";
import { getAccessToken, isSsoEnabled, startSignIn } from "./sso";

export type HealthResponse = {
  status: string;
};

/**
 * Single HTTP client for the GreenHill ISMP backend (Django REST Framework).
 *
 * Every piece of application data (departments, categories, subcategories,
 * campuses, services, tickets, help content and FAQs) is served by this API.
 * The frontend never reads catalogue data from local constants.
 */
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8001/api/v1",
  timeout: 15_000,
  headers: {
    Accept: "application/json",
  },
});

/** Attach the sign-in token to every request, when there is one. */
apiClient.interceptors.request.use((config) => {
  const isPublicReport = window.location.pathname === "/report";
  const token = isPublicReport ? null : getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (
      isSsoEnabled() &&
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      window.location.pathname !== "/report"
    ) {
      void startSignIn().catch(() => undefined);
    }
    return Promise.reject(error);
  }
);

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
          : axiosError.code === "ECONNABORTED" || axiosError.code === "ETIMEDOUT"
            ? "The server took too long to answer, so nothing was sent. Large files can be slow: try again, or send with fewer or smaller files."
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

/**
 * True when a request failed only because its AbortController cancelled it.
 * Callers must ignore such failures instead of reporting them to the user.
 */
export function isRequestCancelled(
  error: unknown,
  signal?: AbortSignal
): boolean {
  if (signal?.aborted) return true;
  if (axios.isCancel(error)) return true;
  return (error as { name?: unknown } | null | undefined)?.name === "AbortError";
}

export async function getHealth(): Promise<HealthResponse> {
  const response = await apiClient.get<HealthResponse>("/health/");
  return response.data;
}

// Fetches the list of categories from the server.
export async function getDepartments(): Promise<unknown[]> {
  const response = await apiClient.get<unknown[]>("/categories/");
  return response.data;
}