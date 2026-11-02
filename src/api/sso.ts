/**
 * ISMP sign-in through the GreenHill auth service (OAuth with PKCE).
 * The browser never sees ISMP's client secret: the ISMP backend swaps the
 * one-time code for a token (POST /auth/token/).
 */

const VERIFIER_KEY = "ismp.pkce_verifier";
const STATE_KEY = "ismp.pkce_state";

const AUTH_API_URL = (
  import.meta.env.VITE_AUTH_API_URL || "http://localhost:8000"
).replace(/\/$/, "");
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1"
).replace(/\/$/, "");
const CLIENT_ID = import.meta.env.VITE_ISMP_CLIENT_ID?.trim() || "";

let accessToken: string | null = null;
let tokenExpiresAt = 0;
let signInStarted = false;

export function isSsoEnabled(): boolean {
  return ["1", "true", "yes", "on"].includes(
    (import.meta.env.VITE_SSO_ENABLED || "").trim().toLowerCase()
  );
}

/** Where auth sends the browser back to. Must match the auth settings exactly. */
export function redirectUri(): string {
  return `${window.location.origin}/callback`;
}

export function getAccessToken(): string | null {
  if (accessToken && tokenExpiresAt && Date.now() >= tokenExpiresAt) {
    clearAccessToken();
  }
  return accessToken;
}

export function clearAccessToken(): void {
  accessToken = null;
  tokenExpiresAt = 0;
  signInStarted = false;
}

/* ---------- PKCE helpers ---------- */

const ALPHABET =
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

function randomString(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % 62]).join("");
}

async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier)
  );
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/* ---------- step 1: send the browser to auth ---------- */

export async function startSignIn(): Promise<void> {
  if (signInStarted) return;
  if (!CLIENT_ID) {
    throw new Error("ISMP sign-in is not configured. Contact your administrator.");
  }
  signInStarted = true;

  try {
    const verifier = randomString(64);
    const state = randomString(24);
    sessionStorage.setItem(VERIFIER_KEY, verifier);
    sessionStorage.setItem(STATE_KEY, state);

    const params = new URLSearchParams({
      response_type: "code",
      client_id: CLIENT_ID,
      redirect_uri: redirectUri(),
      scope: "openid profile email incident",
      state,
      code_challenge: await challengeFor(verifier),
      code_challenge_method: "S256",
    });
    window.location.assign(`${AUTH_API_URL}/o/authorize/?${params.toString()}`);
  } catch (error) {
    signInStarted = false;
    throw error;
  }
}

/* ---------- step 2: back from auth, swap the code for a token ---------- */

export async function finishSignIn(code: string, state: string): Promise<void> {
  const savedState = sessionStorage.getItem(STATE_KEY);
  const verifier = sessionStorage.getItem(VERIFIER_KEY);
  sessionStorage.removeItem(STATE_KEY);
  sessionStorage.removeItem(VERIFIER_KEY);

  if (!savedState || savedState !== state || !verifier) {
    throw new Error("The sign-in could not be verified. Please try again.");
  }

  const response = await fetch(`${API_BASE_URL}/auth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code,
      code_verifier: verifier,
      redirect_uri: redirectUri(),
    }),
  });
  if (!response.ok) {
    throw new Error("Sign-in failed. Please try again.");
  }

  const data = (await response.json()) as {
    access_token?: unknown;
    expires_in?: unknown;
  };
  if (typeof data.access_token !== "string" || !data.access_token) {
    throw new Error("The sign-in service sent no access token.");
  }

  accessToken = data.access_token;
  const expiresIn =
    typeof data.expires_in === "number" ? data.expires_in : Number(data.expires_in);
  tokenExpiresAt =
    Number.isFinite(expiresIn) && expiresIn > 0
      ? Date.now() + expiresIn * 1000
      : 0;
  signInStarted = false;
}

function postLogoutUri(): string {
  const configured = import.meta.env.VITE_ISMP_POST_LOGOUT_URL?.trim();
  const target = new URL(configured || `${window.location.origin}/login`);
  if (
    target.origin !== window.location.origin ||
    target.username ||
    target.password
  ) {
    throw new Error("The ISMP sign-out address is not allowed.");
  }
  return target.toString();
}

export async function revokeAndLogout(): Promise<string> {
  const token = getAccessToken();
  const next = postLogoutUri();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${AUTH_API_URL}/auth/logout/`, {
    method: "POST",
    credentials: "include",
    headers,
    body: JSON.stringify({ next }),
  });
  if (!response.ok) {
    throw new Error("Could not end the GreenHill sign-in session. Please try again.");
  }

  const data = (await response.json()) as { redirect_to?: unknown };
  let destination = next;
  if (typeof data.redirect_to === "string" && data.redirect_to) {
    const returned = new URL(data.redirect_to, window.location.origin);
    if (
      returned.origin === window.location.origin &&
      !returned.username &&
      !returned.password
    ) {
      destination = returned.toString();
    }
  }

  clearAccessToken();
  return destination;
}
