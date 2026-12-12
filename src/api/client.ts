import axios, { AxiosError } from "axios";
import { csrfToken, isSsoEnabled, startSignIn } from "./sso";
import {
  contextHeaderName,
  contextWentStale,
  presentedContext,
} from "./contextHandle";
import { DEMO_LOGIN_PATH, isDemoLoginEnabled } from "./demoLogin";

export type HealthResponse = {
  status: string;
};

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8001/api/v1";

/**
 * Cookies only travel cross-origin when the request asks for them, and a
 * cross-origin API answers with a wildcard origin in development, which the
 * browser then refuses alongside credentials. Every deployment is same origin
 * (Caddy proxies /api/*), where the session cookie travels anyway.
 */
function sameOriginApi(): boolean {
  try {
    return (
      new URL(BASE_URL, window.location.origin).origin ===
      window.location.origin
    );
  } catch {
    return true;
  }
}

/**
 * Single HTTP client for the GreenHill ISMP backend (Django REST Framework).
 *
 * Every piece of application data (departments, categories, subcategories,
 * campuses, services, tickets, help content and FAQs) is served by this API.
 * The frontend never reads catalogue data from local constants.
 *
 * The browser holds no token: the session cookie identifies the person and the
 * backend keeps the tokens, so no request adds an Authorization header.
 */
export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 15_000,
  withCredentials: sameOriginApi(),
  headers: {
    Accept: "application/json",
  },
});

/**
 * Pages that are open to anybody holding the link. A 401 on one of them is just
 * a dead link, not a missing session, so it must not start a sign-in or send a
 * signed-in visitor away from the page they are reading.
 */
function isPublicPage(): boolean {
  const path = window.location.pathname;
  return (
    path === "/report" ||
    path.startsWith("/report/") ||
    path === "/verify" ||
    path.startsWith("/verify/")
  );
}

/**
 * Echo the CSRF token on unsafe requests. The session cookie alone would
 * let another site act as the signed-in person, so the backend rejects those
 * requests without this header.
 *
 * The same place carries the working-context handle, when this tab has one. It
 * is a header and never a query parameter, because a handle in a URL ends up in
 * access logs and in `Referer`. It is only sent once a switch has been made: a
 * tab that has not switched presents nothing and the account's live context
 * stays authoritative.
 */
apiClient.interceptors.request.use((config) => {
  const method = (config.method || "get").toUpperCase();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrf = csrfToken();
    if (csrf) config.headers["X-CSRFToken"] = csrf;
  }
  const handle = presentedContext();
  if (handle) config.headers[contextHeaderName()] = handle;
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    // 409 is how the backend says "your working context is not the one this
    // request presented" (another tab or device switched, or it expired). The
    // handle is dropped so the live context is authoritative again, and the
    // header is told to re-read it.
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 409 &&
      presentedContext()
    ) {
      contextWentStale();
    }

    // No session: ask auth quietly first, so a person still signed in there is
    // renewed without seeing a page they did not ask for. /report and the
    // public certificate pages are public and must never send anyone to sign in.
    if (
      isSsoEnabled() &&
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      !isPublicPage()
    ) {
      if (isDemoLoginEnabled()) {
        // The demo sign-in has its own form; there is no auth page to ask.
        if (window.location.pathname !== DEMO_LOGIN_PATH) {
          window.location.replace(DEMO_LOGIN_PATH);
        }
        return Promise.reject(error);
      }
      void startSignIn({ quiet: true }).catch(() => undefined);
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
