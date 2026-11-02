/**
 * ISMP sign-in through the GreenHill auth service (OAuth with PKCE).
 * The browser never sees ISMP's client secret: the ISMP backend swaps the
 * one-time code for a token (POST /auth/token/).
 */

const TOKEN_KEY = "ismp.access_token";
const EXPIRES_KEY = "ismp.access_token_expires";
const VERIFIER_KEY = "ismp.pkce_verifier";
const STATE_KEY = "ismp.pkce_state";

const AUTH_API_URL = (
  import.meta.env.VITE_AUTH_API_URL || "http://localhost:8000"
).replace(/\/$/, "");
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8001/api/v1"
).replace(/\/$/, "");
const CLIENT_ID = import.meta.env.VITE_ISMP_CLIENT_ID || "";

/** Where auth sends the browser back to. Must match the auth settings exactly. */
function redirectUri(): string {
  return `${window.location.origin}/callback`;
}

/* ---------- token storage (cleared when the tab closes) ---------- */

export function getAccessToken(): string | null {
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) return null;
  const expires = Number(sessionStorage.getItem(EXPIRES_KEY) || 0);
  if (expires && Date.now() > expires) {
    clearAccessToken();
    return null;
  }
  return token;
}

export function clearAccessToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(EXPIRES_KEY);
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
  window.location.href = `${AUTH_API_URL}/o/authorize/?${params.toString()}`;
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

  const data = await response.json();
  sessionStorage.setItem(TOKEN_KEY, data.access_token);
  if (data.expires_in) {
    sessionStorage.setItem(
      EXPIRES_KEY,
      String(Date.now() + Number(data.expires_in) * 1000)
    );
  }
}