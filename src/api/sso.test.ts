import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearAccessToken,
  finishSignIn,
  getAccessToken,
  isSsoEnabled,
  revokeAndLogout,
} from "./sso";

describe("ISMP SSO session", () => {
  afterEach(() => {
    clearAccessToken();
    sessionStorage.clear();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("keeps the OAuth token in memory instead of browser storage", async () => {
    sessionStorage.setItem("ismp.pkce_state", "state-123");
    sessionStorage.setItem("ismp.pkce_verifier", "verifier-123");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          access_token: "opaque-token",
          expires_in: 3600,
        }),
      })
    );

    await finishSignIn("one-time-code", "state-123");

    expect(getAccessToken()).toBe("opaque-token");
    expect(sessionStorage.getItem("ismp.access_token")).toBeNull();
    expect(sessionStorage.getItem("ismp.access_token_expires")).toBeNull();
    expect(sessionStorage.getItem("ismp.pkce_verifier")).toBeNull();
    expect(sessionStorage.getItem("ismp.pkce_state")).toBeNull();
  });

  it("rejects a callback with a state value that does not match", async () => {
    sessionStorage.setItem("ismp.pkce_state", "expected-state");
    sessionStorage.setItem("ismp.pkce_verifier", "verifier-123");

    await expect(finishSignIn("one-time-code", "wrong-state")).rejects.toThrow(
      /could not be verified/
    );
    expect(getAccessToken()).toBeNull();
  });

  it("revokes the Auth session with the bearer token and a same-origin return", async () => {
    vi.stubEnv("VITE_ISMP_POST_LOGOUT_URL", `${window.location.origin}/login`);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: "opaque-token", expires_in: 3600 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ redirect_to: `${window.location.origin}/login` }),
      });
    vi.stubGlobal("fetch", fetchMock);
    sessionStorage.setItem("ismp.pkce_state", "state-123");
    sessionStorage.setItem("ismp.pkce_verifier", "verifier-123");
    await finishSignIn("one-time-code", "state-123");

    const destination = await revokeAndLogout();

    expect(destination).toBe(`${window.location.origin}/login`);
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/auth\/logout\/$/),
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer opaque-token",
        }),
        body: JSON.stringify({ next: `${window.location.origin}/login` }),
      })
    );
    expect(getAccessToken()).toBeNull();
  });

  it("leaves SSO disabled unless the build-time switch is enabled", () => {
    vi.stubEnv("VITE_SSO_ENABLED", "");
    expect(isSsoEnabled()).toBe(false);

    vi.stubEnv("VITE_SSO_ENABLED", "true");
    expect(isSsoEnabled()).toBe(true);
  });
});
