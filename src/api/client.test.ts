import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AxiosError } from "axios";
import type {
  AxiosAdapter,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";

/*
 * The client is what makes a staff request carry the session cookie instead of
 * a token, so the calls that would leave the page are replaced: `startSignIn`
 * navigates, which jsdom cannot do.
 */
const sso = vi.hoisted(() => ({
  isSsoEnabled: vi.fn(() => true),
  startSignIn: vi.fn(() => Promise.resolve()),
  csrfToken: vi.fn(() => "csrf-token-123"),
}));

vi.mock("./sso", async () => {
  const actual = await vi.importActual<typeof import("./sso")>("./sso");
  return { ...actual, ...sso };
});

import { apiClient } from "./client";

/** Every request the client actually sent, in order. */
let sent: InternalAxiosRequestConfig[] = [];
/** The status the fake server answers with, or null for 200. */
let failingWith: number | null = null;

function fakeServer(): AxiosAdapter {
  return async (config) => {
    sent.push(config as InternalAxiosRequestConfig);
    const response = {
      status: failingWith ?? 200,
      statusText: failingWith ? "Error" : "OK",
      headers: {},
      config,
      data: failingWith ? { detail: "no" } : {},
    } as unknown as AxiosResponse;
    if (failingWith !== null) {
      throw new AxiosError(
        "Request failed",
        "ERR_BAD_REQUEST",
        config as InternalAxiosRequestConfig,
        null,
        response
      );
    }
    return response;
  };
}

function headersOf(config: InternalAxiosRequestConfig) {
  return config.headers as unknown as Record<string, unknown>;
}

describe("ISMP API client", () => {
  beforeEach(() => {
    sent = [];
    failingWith = null;
    apiClient.defaults.adapter = fakeServer();
    sso.isSsoEnabled.mockReset().mockReturnValue(true);
    sso.startSignIn.mockReset().mockResolvedValue(undefined);
    sso.csrfToken.mockReset().mockReturnValue("csrf-token-123");
  });

  afterEach(() => {
    window.history.replaceState({}, "", "/");
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("echoes Django's CSRF token on writes, and never a bearer header", async () => {
    await apiClient.post("/tickets/", { title: "Broken tap" });
    await apiClient.get("/tickets/");

    const [write, read] = sent;
    expect(headersOf(write)["X-CSRFToken"]).toBe("csrf-token-123");
    // A safe request needs no token at all.
    expect(headersOf(read)["X-CSRFToken"]).toBeUndefined();
    // Nothing anywhere adds a bearer token: the cookie is the only proof.
    for (const config of sent) {
      expect(headersOf(config).Authorization).toBeUndefined();
      expect(JSON.stringify(headersOf(config))).not.toMatch(/bearer/i);
    }
  });

  it("asks for the cookie when the API is on this origin", async () => {
    vi.stubEnv("VITE_API_BASE_URL", `${window.location.origin}/api/v1`);
    vi.resetModules();
    const fresh = await import("./client");
    fresh.apiClient.defaults.adapter = fakeServer();

    await fresh.apiClient.get("/tickets/");

    expect(sent[0].withCredentials).toBe(true);
  });

  it("asks auth quietly when a staff request comes back 401", async () => {
    failingWith = 401;

    await expect(apiClient.get("/tickets/")).rejects.toBeInstanceOf(AxiosError);

    await vi.waitFor(() =>
      expect(sso.startSignIn).toHaveBeenCalledWith({ quiet: true })
    );
  });

  it("leaves the public report page to report its own failure", async () => {
    failingWith = 401;
    window.history.replaceState({}, "", "/report");

    await expect(apiClient.post("/public/reports/", {})).rejects.toBeInstanceOf(
      AxiosError
    );

    // /report is public: it must never send a visitor to a sign-in page.
    expect(sso.startSignIn).not.toHaveBeenCalled();
  });

  it("does not ask auth when the switch is off", async () => {
    sso.isSsoEnabled.mockReturnValue(false);
    failingWith = 401;

    await expect(apiClient.get("/tickets/")).rejects.toBeInstanceOf(AxiosError);

    expect(sso.startSignIn).not.toHaveBeenCalled();
  });

  it("reports a server error without starting a sign-in", async () => {
    failingWith = 500;

    await expect(apiClient.get("/tickets/")).rejects.toBeInstanceOf(AxiosError);

    expect(sso.startSignIn).not.toHaveBeenCalled();
  });
});
