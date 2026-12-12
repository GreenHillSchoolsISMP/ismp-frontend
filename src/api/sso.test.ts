import { afterEach, describe, expect, it, vi } from "vitest";
import {
  consumeReturnPath,
  csrfToken,
  dashboardPathForRole,
  endSession,
  fetchSession,
  finishSignIn,
  forgetSignInState,
  isSsoEnabled,
  NO_ACCESS_MESSAGE,
  signInFailure,
} from "./sso";

/** The body `/auth/session/` answers with for a signed-in person. */
const SESSION_PAYLOAD = {
  id: 7,
  email: "person@greenhill.edu",
  name: "Person Example",
  role: "Staff",
  is_staff: true,
  authorized_systems: ["ISMP", "PMS"],
};

/** The same person as this app reads them. */
const SESSION_USER = {
  id: 7,
  email: "person@greenhill.edu",
  name: "Person Example",
  role: "Staff",
  is_staff: true,
  systems: ["ISMP", "PMS"],
};

function jsonResponse(payload: unknown, ok = true) {
  return { ok, status: ok ? 200 : 500, json: async () => payload };
}

function setCsrfCookie() {
  document.cookie = "csrftoken=token-123";
}

function clearCsrfCookie() {
  document.cookie = "csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
}

describe("ISMP SSO session", () => {
  afterEach(() => {
    // Also drops the session handed over from the previous test.
    forgetSignInState();
    sessionStorage.clear();
    clearCsrfCookie();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it.each([
    ["Staff", "/staff"],
    ["Teacher", "/staff"],
    ["Student", "/staff"],
    ["Parent", "/staff"],
    ["Campus Action Officer", "/officer"],
    ["Department Supervisor", "/dashboard"],
    ["Department Head", "/dashboard"],
    ["Administrator", "/admin"],
    ["Unrecognized role", "/staff"],
  ])("selects %s's home page", (role, destination) => {
    expect(dashboardPathForRole(role)).toBe(destination);
    expect(consumeReturnPath(role)).toBe(destination);
  });

  it("swaps the code for a session the backend keeps, and no token stays in the browser", async () => {
    sessionStorage.setItem("ismp.pkce_state", "state-123");
    sessionStorage.setItem("ismp.pkce_verifier", "verifier-123");
    sessionStorage.setItem("ismp.pkce_prompt", "none");
    setCsrfCookie();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ signed_in: true }))
      .mockResolvedValueOnce(
        jsonResponse({ signed_in: true, user: SESSION_PAYLOAD })
      );
    vi.stubGlobal("fetch", fetchMock);

    const user = await finishSignIn("one-time-code", "state-123");

    expect(user).toEqual(SESSION_USER);
    const [exchangeUrl, exchange] = fetchMock.mock.calls[0];
    expect(exchangeUrl).toMatch(/\/api\/v1\/auth\/token\/$/);
    expect(exchange).toMatchObject({
      method: "POST",
      credentials: "same-origin",
    });
    expect(exchange.headers["X-CSRFToken"]).toBe("token-123");
    expect(JSON.parse(exchange.body)).toEqual({
      code: "one-time-code",
      code_verifier: "verifier-123",
      redirect_uri: `${window.location.origin}/callback`,
    });
    // The one-time code is spent: the PKCE material goes with it, and nothing
    // token-shaped is left for the browser to hold.
    expect(sessionStorage.getItem("ismp.pkce_verifier")).toBeNull();
    expect(sessionStorage.getItem("ismp.pkce_state")).toBeNull();
    expect(sessionStorage.getItem("ismp.pkce_prompt")).toBeNull();
    expect(sessionStorage.getItem("ismp.access_token")).toBeNull();
  });

  it("hands the confirmed session to the app that mounts next", async () => {
    sessionStorage.setItem("ismp.pkce_state", "state-123");
    sessionStorage.setItem("ismp.pkce_verifier", "verifier-123");
    const exchange = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ signed_in: true }))
      .mockResolvedValueOnce(jsonResponse({ signed_in: true, user: SESSION_PAYLOAD }));
    vi.stubGlobal("fetch", exchange);
    await finishSignIn("one-time-code", "state-123");

    // The app asks the same question moments later: answered from the check
    // just made instead of another round trip.
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse({ signed_in: false }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchSession()).resolves.toEqual({
      state: "signed-in",
      user: SESSION_USER,
    });
    expect(fetchMock).not.toHaveBeenCalled();

    // Handed over once only: the next check asks the backend again.
    await expect(fetchSession()).resolves.toEqual({ state: "signed-out" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects a code that comes back with a state it did not send", async () => {
    sessionStorage.setItem("ismp.pkce_state", "expected-state");
    sessionStorage.setItem("ismp.pkce_verifier", "verifier-123");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(finishSignIn("one-time-code", "wrong-state")).rejects.toThrow(
      /could not be verified/
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("ismp.pkce_verifier")).toBeNull();
  });

  it("reports who is signed in, and says so plainly when nobody is", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        jsonResponse({ signed_in: true, user: SESSION_PAYLOAD })
      )
    );
    await expect(fetchSession()).resolves.toEqual({
      state: "signed-in",
      user: SESSION_USER,
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(jsonResponse({ signed_in: false }))
    );
    await expect(fetchSession()).resolves.toEqual({ state: "signed-out" });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(jsonResponse({ detail: "boom" }, false))
    );
    await expect(fetchSession()).resolves.toEqual({ state: "unreachable" });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValueOnce(
        Object.assign(new Error("cancelled"), { name: "AbortError" })
      )
    );
    await expect(fetchSession()).resolves.toEqual({ state: "aborted" });
  });

  it("asks auth quietly first, so nobody sees a sign-in page they did not ask for", async () => {
    vi.stubEnv("VITE_ISMP_CLIENT_ID", "ismp-test-client");
    vi.resetModules();
    const fresh = await import("./sso");

    const quiet = new URL(fresh.signInUrl("state-123", "challenge-123", true));
    expect(quiet.pathname).toBe("/o/authorize/");
    expect(quiet.searchParams.get("client_id")).toBe("ismp-test-client");
    expect(quiet.searchParams.get("prompt")).toBe("none");
    expect(quiet.searchParams.get("state")).toBe("state-123");
    expect(quiet.searchParams.get("code_challenge")).toBe("challenge-123");
    expect(quiet.searchParams.get("code_challenge_method")).toBe("S256");
    expect(quiet.searchParams.get("redirect_uri")).toBe(
      `${window.location.origin}/callback`
    );

    // The interactive attempt is the same address without prompt=none.
    const interactive = new URL(
      fresh.signInUrl("state-123", "challenge-123", false)
    );
    expect(interactive.searchParams.has("prompt")).toBe(false);
  });

  it("sends a browser that is not signed in to the workspace, once", () => {
    vi.stubEnv("VITE_AUTH_WORKSPACE_URL", "https://auth.example.test/workspaces");
    // The silent request that just came back empty-handed recorded this.
    sessionStorage.setItem("ismp.pkce_prompt", "none");

    expect(signInFailure("login_required")).toEqual({
      kind: "workspace",
      url: "https://auth.example.test/workspaces",
    });

    // Remembered: a server that keeps answering "login_required" shows the
    // error screen instead of bouncing the browser between the two apps.
    expect(signInFailure("login_required")).toEqual({
      kind: "failed",
      message: "Sign-in was not completed. Please try again.",
    });
  });

  it.each([
    "login_required",
    "consent_required",
    "interaction_required",
    "access_denied",
  ])("sends %s to the workspace when the silent request found nobody", (error) => {
    vi.stubEnv("VITE_AUTH_WORKSPACE_URL", "https://auth.example.test/workspaces");
    sessionStorage.setItem("ismp.pkce_prompt", "none");

    expect(signInFailure(error)).toEqual({
      kind: "workspace",
      url: "https://auth.example.test/workspaces",
    });
  });

  it("builds the workspace from the auth front end when none is configured", () => {
    vi.stubEnv("VITE_AUTH_WORKSPACE_URL", "");
    vi.stubEnv("VITE_AUTH_LOGIN_URL", "https://auth.example.test/");
    sessionStorage.setItem("ismp.pkce_prompt", "none");

    expect(signInFailure("login_required")).toEqual({
      kind: "workspace",
      url: "https://auth.example.test/workspaces",
    });
  });

  it("explains a missing workspace address instead of guessing one", () => {
    vi.stubEnv("VITE_AUTH_WORKSPACE_URL", "");
    vi.stubEnv("VITE_AUTH_LOGIN_URL", "");
    sessionStorage.setItem("ismp.pkce_prompt", "none");

    const failure = signInFailure("login_required");
    expect(failure.kind).toBe("failed");
    expect(failure).toMatchObject({
      message: expect.stringMatching(/not set up/),
    });
  });

  it("shows the no-access page auth describes, with its own wording", () => {
    // A visible attempt, which is the only way past the workspace hand-off.
    sessionStorage.setItem("ismp.pkce_prompt", "default");
    expect(signInFailure("access_denied", "Ask the registrar.")).toEqual({
      kind: "no-access",
      message: "Ask the registrar.",
    });
    expect(signInFailure("access_denied")).toEqual({
      kind: "no-access",
      message: NO_ACCESS_MESSAGE,
    });
    expect(signInFailure("server_error", "auth is unwell")).toEqual({
      kind: "failed",
      message: "auth is unwell",
    });
  });

  it("ends the session here, then leaves for auth's sign-out page", async () => {
    setCsrfCookie();
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        signed_in: false,
        logout_url:
          "http://localhost:8000/logout/?client_id=ismp&post_logout_redirect_uri=https%3A%2F%2Fismp.example%2Flogin",
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const destination = await endSession();

    expect(destination).toBe(
      "http://localhost:8000/logout/?client_id=ismp&post_logout_redirect_uri=https%3A%2F%2Fismp.example%2Flogin"
    );
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/auth\/logout\/$/);
    expect(init).toMatchObject({ method: "POST", credentials: "same-origin" });
    expect(init.headers["X-CSRFToken"]).toBe("token-123");
  });

  it("refuses a sign-out address that is not auth's", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        jsonResponse({ signed_in: false, logout_url: "https://evil.example/out" })
      )
    );

    await expect(endSession()).rejects.toThrow(/not allowed/);
  });

  it("says so when the session could not be ended", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(jsonResponse({ detail: "gone" }, false))
    );

    await expect(endSession()).rejects.toThrow(/Could not end/);
  });

  it("reads the CSRF token Django planted, so unsafe requests can be accepted", () => {
    expect(csrfToken()).toBe("");
    document.cookie = "csrftoken=a%2Bb%3D";
    expect(csrfToken()).toBe("a+b=");
  });

  it("remembers the page that asked, so sign-in can open it again", async () => {
    vi.stubEnv("VITE_SSO_ENABLED", "true");
    vi.stubEnv("VITE_ISMP_CLIENT_ID", "ismp-client");
    const original = window.location;
    const replace = vi.fn();
    Object.defineProperty(window, "location", {
      value: {
        ...original,
        pathname: "/tickets/42",
        search: "?tab=open",
        hash: "",
        replace,
        assign: vi.fn(),
      },
      configurable: true,
      writable: true,
    });
    try {
      const sso = await import("./sso");
      await sso.startSignIn({ quiet: true });
      // Replace, so Back does not land on the screen that only handed over.
      expect(replace).toHaveBeenCalledTimes(1);
      expect(replace.mock.calls[0][0]).toContain("/o/authorize/");
      expect(consumeReturnPath()).toBe("/tickets/42?tab=open");
      // Read once: a later sign-in starts from the staff home again.
      expect(consumeReturnPath()).toBe("/staff");
    } finally {
      Object.defineProperty(window, "location", {
        value: original,
        configurable: true,
        writable: true,
      });
    }
  });

  it("keeps the first page when the sign-in page has to ask again", async () => {
    vi.stubEnv("VITE_SSO_ENABLED", "true");
    vi.stubEnv("VITE_ISMP_CLIENT_ID", "ismp-client");
    const original = window.location;
    Object.defineProperty(window, "location", {
      value: {
        ...original,
        pathname: "/callback",
        search: "",
        hash: "",
        replace: vi.fn(),
        assign: vi.fn(),
      },
      configurable: true,
      writable: true,
    });
    sessionStorage.setItem("ismp.pkce_return_to", "/incidents/9");
    try {
      const sso = await import("./sso");
      await sso.startSignIn();
      expect(consumeReturnPath()).toBe("/incidents/9");
    } finally {
      Object.defineProperty(window, "location", {
        value: original,
        configurable: true,
        writable: true,
      });
    }
  });

  describe("after signing out", () => {
    const WORKSPACE = "https://auth.test/workspaces";

    async function loadSso() {
      vi.stubEnv("VITE_SSO_ENABLED", "true");
      vi.stubEnv("VITE_ISMP_CLIENT_ID", "ismp-client");
      vi.stubEnv("VITE_AUTH_WORKSPACE_URL", WORKSPACE);
      return import("./sso");
    }

    function stubLocation(replace: () => void) {
      const original = window.location;
      Object.defineProperty(window, "location", {
        value: { ...original, pathname: "/", search: "", hash: "", replace, assign: vi.fn() },
        configurable: true,
        writable: true,
      });
      return () =>
        Object.defineProperty(window, "location", {
          value: original,
          configurable: true,
          writable: true,
        });
    }

    it("names the workspace only for a tab that has just signed out", async () => {
      const sso = await loadSso();
      expect(sso.signedOutWorkspaceUrl()).toBe("");
      sso.rememberSignedOut();
      expect(sso.signedOutWorkspaceUrl()).toBe(WORKSPACE);
    });

    it("names nothing when the deployment has no workspace address", async () => {
      vi.stubEnv("VITE_SSO_ENABLED", "true");
      vi.stubEnv("VITE_AUTH_WORKSPACE_URL", "");
      vi.stubEnv("VITE_AUTH_LOGIN_URL", "");
      const sso = await import("./sso");
      sso.rememberSignedOut();
      expect(sso.signedOutWorkspaceUrl()).toBe("");
    });

    it("leaves for the workspace once, using up the mark", async () => {
      const sso = await loadSso();
      const replace = vi.fn();
      const restore = stubLocation(replace);
      try {
        sso.rememberSignedOut();
        sso.leaveForWorkspace(WORKSPACE);
        expect(replace).toHaveBeenCalledWith(WORKSPACE);
        expect(sso.signedOutWorkspaceUrl()).toBe("");
      } finally {
        restore();
      }
    });

    it("sends a quiet sign-in to the workspace instead of signing back in", async () => {
      const sso = await loadSso();
      const replace = vi.fn();
      const restore = stubLocation(replace);
      try {
        sso.rememberSignedOut();
        await sso.startSignIn({ quiet: true });
        expect(replace).toHaveBeenCalledTimes(1);
        expect(replace).toHaveBeenCalledWith(WORKSPACE);
      } finally {
        restore();
      }
    });

    it("lets the staff entry sign in on purpose after signing out", async () => {
      const sso = await loadSso();
      const replace = vi.fn();
      const restore = stubLocation(replace);
      try {
        sso.rememberSignedOut();
        await sso.startSignIn({ quiet: true, staff: true });
        expect(replace.mock.calls[0][0]).toContain("/o/authorize/");
      } finally {
        restore();
      }
    });
  });

  it("ignores a remembered page that would leave this site", () => {
    for (const trap of ["https://elsewhere.test/x", "//elsewhere.test/x", "\\\\elsewhere.test"]) {
      sessionStorage.setItem("ismp.pkce_return_to", trap);
      expect(consumeReturnPath()).toBe("/staff");
    }
  });

  it("leaves SSO disabled unless the build-time switch is enabled", () => {
    vi.stubEnv("VITE_SSO_ENABLED", "");
    expect(isSsoEnabled()).toBe(false);

    vi.stubEnv("VITE_SSO_ENABLED", "true");
    expect(isSsoEnabled()).toBe(true);
  });
});