/**
 * ISMP sign-in through the GreenHill auth service (OAuth with PKCE).
 *
 * The browser never holds a token. The ISMP backend swaps the one-time code,
 * keeps the access and refresh tokens on the server and answers the browser
 * with one HttpOnly session cookie, so everything here deals in that cookie:
 * this file only remembers the PKCE verifier and the state for the one redirect
 * that is in flight.
 */

import { authWorkspaceUrl } from "./workspace";
import type { ActiveContextDto } from "./types";

const VERIFIER_KEY = "ismp.pkce_verifier";
const STATE_KEY = "ismp.pkce_state";
/** Which kind of request produced the redirect, so /callback can answer once. */
const PROMPT_KEY = "ismp.pkce_prompt";
/** The page the redirect interrupted, so /callback can open it again. */
const RETURN_KEY = "ismp.pkce_return_to";
/** Set when the browser was forwarded to the workspace, so it happens once. */
const WORKSPACE_KEY = "ismp.workspace_forward";
/**
 * Set when this tab has just signed out. The next ask to sign in goes to the
 * workspace page, where every system is listed, instead of quietly signing the
 * person straight back in.
 */
const SIGNED_OUT_KEY = "ismp.signed_out";
/**
 * Set once the staff entry has already fallen back to the visible authorize
 * page, so a deployment that keeps answering `login_required` shows the error
 * screen instead of asking auth again and again.
 */
const STAFF_KEY = "ismp.staff_visible_attempt";

/** The signed-in role's home page, with Staff as the safe fallback. */
export function dashboardPathForRole(role: string): string {
  switch (role) {
    case "Campus Action Officer":
      return "/officer";
    case "Department Supervisor":
    case "Department Head":
      return "/dashboard";
    case "Administrator":
      return "/admin";
    case "Staff":
    case "Teacher":
    case "Student":
    case "Parent":
    default:
      return "/staff";
  }
}

const AUTH_API_URL = (
  import.meta.env.VITE_AUTH_API_URL || "http://localhost:8000"
).replace(/\/$/, "");
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8001/api/v1"
).replace(/\/$/, "");
const CLIENT_ID = import.meta.env.VITE_ISMP_CLIENT_ID?.trim() || "";

/** The system scope ISMP asks auth for; access is decided on this scope. */
const SCOPE = "openid profile email incident";

/** Shown when auth says the account cannot open this system. */
export const NO_ACCESS_MESSAGE =
  "You don't have access to ISMP. Contact your administrator.";

/** Shown when this deployment has no workspace address to forward anyone to. */
export const NO_WORKSPACE_MESSAGE =
  "Sign-in is not set up on this server. Contact your administrator.";

/** Who is signed in, as the ISMP backend reports it. Never carries a token. */
export interface SsoUser {
  id: number;
  email: string;
  name: string;
  role: string;
  is_staff: boolean;
  /**
   * The photo auth holds for the account, as a full https link that changes
   * when the photo changes. Absent when the account has no photo, which is what
   * tells the header to draw initials instead.
   */
  picture?: string;
  /**
   * The systems this account may open, by the names auth uses. Empty when the
   * deployment does not report them, which is why the header then offers the
   * workspace only.
   */
  systems: string[];
  /**
   * The role and place the account is working as, when the deployment runs the
   * context engine. Absent otherwise, and then the single `role` above is the
   * whole story.
   */
  context?: ActiveContextDto;
}

/** The context payload the session carries, when there is one. */
function readContext(payload: unknown): ActiveContextDto | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const data = payload as ActiveContextDto;
  if (typeof data.role_code !== "string" || !data.role_code) return undefined;
  return data;
}

export type SsoSession =
  | { state: "signed-in"; user: SsoUser }
  /** No ISMP session: the browser has to sign in (quietly, at first). */
  | { state: "signed-out" }
  | { state: "unreachable" }
  /** The caller cancelled the check before the backend answered. */
  | { state: "aborted" };

export interface SignInOptions {
  /**
   * Ask auth quietly (`prompt=none`): it answers with a code only when the
   * browser is already signed in there, and with `error=login_required` when it
   * is not, so nobody sees a sign-in page they did not ask for.
   */
  quiet?: boolean;
  /**
   * The attempt started at the staff entry (`/signin`). When the quiet answer
   * is "nobody is signed in", that entry asks auth again with the sign-in page
   * showing, instead of sending the person to the workspace.
   */
  staff?: boolean;
}

/** What `/callback` should do with an error auth sent back instead of a code. */
export type SignInFailure =
  /** The account may not open ISMP: show the "no access" page. */
  | { kind: "no-access"; message: string }
  /**
   * The staff entry's quiet ask found nobody signed in: sign in visibly at
   * auth, which is the page a member of staff came here for.
   */
  | { kind: "authorize" }
  /**
   * Nobody was signed in at auth: signing in happens in the workspace, so the
   * browser is forwarded to it instead of to an authorize page.
   */
  | { kind: "workspace"; url: string }
  | { kind: "failed"; message: string };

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

/**
 * The CSRF token Django planted in this page, or "" before the first request.
 *
 * Every POST, PUT, PATCH and DELETE echoes it back: the session cookie alone
 * would let another site act as the signed-in person.
 */
export function csrfToken(): string {
  const prefix = "csrftoken=";
  const found = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return found ? decodeURIComponent(found.slice(prefix.length)) : "";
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

/**
 * The address auth is asked to sign this browser in at.
 *
 * `prompt=none` makes it a quiet request: auth answers with a one-time code
 * only when the browser is already signed in there, and with
 * `error=login_required` when it is not, so nobody has to see a sign-in page
 * they did not ask for.
 */
export function signInUrl(
  state: string,
  codeChallenge: string,
  quiet: boolean
): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: CLIENT_ID,
    redirect_uri: redirectUri(),
    scope: SCOPE,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });
  if (quiet) params.set("prompt", "none");
  return `${AUTH_API_URL}/o/authorize/?${params.toString()}`;
}

export async function startSignIn({
  quiet = false,
  staff = false,
}: SignInOptions = {}): Promise<void> {
  // Several failed requests can ask at once; one redirect is enough.
  if (signInStarted) return;

  // Someone who has just signed out lands on the workspace, the page that lists
  // every GreenHill system, and chooses from there. A quiet sign-in here could
  // silently put them straight back in. The staff entry is a deliberate choice
  // to sign in, so it is left alone.
  if (!staff && justSignedOut()) {
    const workspace = authWorkspaceUrl();
    if (workspace) {
      forgetSignedOut();
      signInStarted = true;
      window.location.replace(workspace);
      return;
    }
  }
  if (!CLIENT_ID) {
    throw new Error("ISMP sign-in is not configured. Contact your administrator.");
  }
  signInStarted = true;

  try {
    rememberReturnPath();
    const verifier = randomString(64);
    const state = randomString(24);
    sessionStorage.setItem(VERIFIER_KEY, verifier);
    sessionStorage.setItem(STATE_KEY, state);
    sessionStorage.setItem(
      PROMPT_KEY,
      // "staff" is a quiet ask too, but its empty-handed answer is a sign-in
      // page rather than a trip to the workspace, so it is remembered apart.
      staff && quiet ? "staff" : quiet ? "none" : "default"
    );

    // Replace, not assign: Back must not return to the screen that only
    // existed to hand the browser over.
    window.location.replace(
      signInUrl(state, await challengeFor(verifier), quiet)
    );
  } catch (error) {
    signInStarted = false;
    throw error;
  }
}

/**
 * Remembers the page the redirect interrupts so /callback can open it again.
 *
 * The sign-in pages themselves never count: asking again from /callback must
 * keep the page that first sent the person there. The public page and /report
 * are open to visitors, so sign-in must not send anybody back to them: staff
 * land on the home of their role instead.
 */
function rememberReturnPath(): void {
  const { pathname, search, hash } = window.location;
  if (["/", "/callback", "/login", "/signin", "/report"].includes(pathname)) {
    return;
  }
  sessionStorage.setItem(RETURN_KEY, `${pathname}${search}${hash}`);
}

/**
 * The page sign-in interrupted, once, or the staff home.
 *
 * Only a path on this site is accepted, so a tampered entry cannot send the
 * browser somewhere else after a successful sign-in.
 */
export function consumeReturnPath(role = ""): string {
  const saved = sessionStorage.getItem(RETURN_KEY);
  sessionStorage.removeItem(RETURN_KEY);
  return saved && isLocalPath(saved) ? saved : dashboardPathForRole(role);
}

function isLocalPath(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//") && !path.includes("\\");
}

/* ---------- step 2: back from auth, swap the code for a session ---------- */

/**
 * Hands the code to the ISMP backend, which keeps the tokens and answers with
 * the session cookie. Resolves with who is signed in; the browser never sees a
 * token, so there is nothing here to store.
 */
export async function finishSignIn(
  code: string,
  state: string
): Promise<SsoUser> {
  const savedState = sessionStorage.getItem(STATE_KEY);
  const verifier = sessionStorage.getItem(VERIFIER_KEY);
  sessionStorage.removeItem(STATE_KEY);
  sessionStorage.removeItem(VERIFIER_KEY);
  sessionStorage.removeItem(PROMPT_KEY);
  // The staff entry's one visible attempt is spent; a later sign-out starts
  // with a clean budget.
  sessionStorage.removeItem(STAFF_KEY);

  if (!savedState || savedState !== state || !verifier) {
    throw new Error("The sign-in could not be verified. Please try again.");
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const csrf = csrfToken();
  if (csrf) headers["X-CSRFToken"] = csrf;

  const response = await fetch(`${API_BASE_URL}/auth/token/`, {
    method: "POST",
    credentials: "same-origin",
    headers,
    body: JSON.stringify({
      code,
      code_verifier: verifier,
      redirect_uri: redirectUri(),
    }),
  });
  if (!response.ok) {
    throw new Error("Sign-in failed. Please try again.");
  }

  // The backend answers with a cookie, not a token, so read the session back:
  // a server without session support then fails here instead of looping.
  const session = await fetchSession();
  if (session.state === "signed-in") {
    // The app that mounts a moment from now asks the very same question, so
    // answer it from here: that round trip used to sit between the sign-in and
    // the first screen.
    pendingSession = { user: session.user, at: Date.now() };
    return session.user;
  }
  if (session.state === "signed-out") {
    throw new Error(
      "Sign-in is not configured correctly on the server. Contact your administrator."
    );
  }
  throw new Error("Sign-in could not be confirmed. Please try again.");
}

/**
 * The session `/callback` has just confirmed, kept for the one check that
 * follows it in the same page: the app mounts a tick later and asks who is
 * signed in again, which cost a whole round trip before the first screen could
 * draw. Signed-in answers only, used once, and forgotten after a few seconds.
 */
let pendingSession: { user: SsoUser; at: number } | null = null;
const PENDING_SESSION_MS = 5000;

/** The remembered answer, once, while it is still fresh; null otherwise. */
function takePendingSession(): SsoSession | null {
  const pending = pendingSession;
  pendingSession = null;
  if (!pending || Date.now() - pending.at > PENDING_SESSION_MS) return null;
  return { state: "signed-in", user: pending.user };
}

/**
 * Who the session cookie belongs to, straight from the ISMP backend.
 *
 * Pass an {@link AbortSignal} to cancel the check (for example when the screen
 * that asked for it goes away); a cancelled check reports `aborted` rather than
 * being mistaken for an unreachable backend.
 */
export async function fetchSession(
  signal?: AbortSignal
): Promise<SsoSession> {
  const pending = takePendingSession();
  if (pending) return pending;

  try {
    const response = await fetch(`${API_BASE_URL}/auth/session/`, {
      // Same origin in every deployment (Caddy proxies /api/*), and the cookie
      // is the whole of the browser's authority, so it has to travel with this.
      credentials: "same-origin",
      headers: { Accept: "application/json" },
      signal,
    });
    if (!response.ok) return { state: "unreachable" };

    const data = (await response.json()) as {
      signed_in?: unknown;
      user?: unknown;
    };
    if (data.signed_in !== true) return { state: "signed-out" };

    const user = readUser(data.user);
    if (!user) return { state: "signed-out" };
    // Signed in, so an earlier forward to the workspace has done its job.
    forgetWorkspaceForward();
    forgetSignedOut();
    return { state: "signed-in", user };
  } catch (error) {
    const aborted =
      signal?.aborted ||
      (error instanceof Error && error.name === "AbortError");
    return { state: aborted ? "aborted" : "unreachable" };
  }
}

function readUser(payload: unknown): SsoUser | null {
  if (!payload || typeof payload !== "object") return null;
  const data = payload as Record<string, unknown>;
  if (typeof data.email !== "string" || !data.email) return null;
  return {
    id: typeof data.id === "number" ? data.id : 0,
    email: data.email,
    name: typeof data.name === "string" ? data.name : data.email,
    role: typeof data.role === "string" ? data.role : "",
    is_staff: data.is_staff === true,
    picture: readPicture(data.picture),
    systems: readSystems(data.authorized_systems),
    context: readContext(data.context),
  };
}

/** The photo link auth sent, or nothing when the account has no photo. */
function readPicture(payload: unknown): string | undefined {
  if (typeof payload !== "string") return undefined;
  const picture = payload.trim();
  // The value ends up in an <img src>, so only a full http(s) link is taken.
  if (!/^https?:\/\//i.test(picture)) return undefined;
  return picture;
}

/** The system names auth says this account may open, in the order it sent them. */
function readSystems(payload: unknown): string[] {
  if (!Array.isArray(payload)) return [];
  return payload.filter(
    (name): name is string => typeof name === "string" && name.trim() !== ""
  );
}

/** The answers that mean "nobody is signed in at auth". */
const NO_SESSION_ERRORS = [
  "login_required",
  "consent_required",
  "interaction_required",
  "access_denied",
];

/**
 * Reads an OAuth error auth sent to `/callback` and says what to do about it.
 *
 * A quiet request (`prompt=none`) is what makes the card click instant for
 * someone already signed in at auth. When the staff entry's quiet request comes
 * back empty-handed, staff signing in means showing auth's sign-in page, so the
 * same entry asks again with `prompt` left out. Any other quiet request that
 * comes back empty-handed ends in the workspace: signing in belongs to the
 * workspace page, and that forward happens once per tab, which is what stops a
 * deployment that keeps answering `login_required` from bouncing the browser
 * between the two applications for ever.
 */
export function signInFailure(error: string, description = ""): SignInFailure {
  const message = description.trim();
  const notCompleted = {
    kind: "failed" as const,
    message: message || "Sign-in was not completed. Please try again.",
  };

  if (staffAttempt() && error !== "access_denied" && NO_SESSION_ERRORS.includes(error)) {
    if (staffVisibleAttempt()) return notCompleted;
    rememberStaffVisibleAttempt();
    return { kind: "authorize" };
  }

  if (quietAttempt() && NO_SESSION_ERRORS.includes(error)) {
    const url = authWorkspaceUrl();
    if (!url) return { kind: "failed", message: NO_WORKSPACE_MESSAGE };
    if (workspaceForward()) return notCompleted;
    rememberWorkspaceForward();
    return { kind: "workspace", url };
  }

  // A refusal that arrived outside the quiet path is about the account itself.
  if (error === "access_denied") {
    return { kind: "no-access", message: message || NO_ACCESS_MESSAGE };
  }
  return notCompleted;
}

/** True when the redirect in flight was a quiet one (`prompt=none`). */
function quietAttempt(): boolean {
  const prompt = sessionStorage.getItem(PROMPT_KEY);
  return prompt === "none" || prompt === "staff";
}

/** True when the redirect in flight started at the staff entry (`/signin`). */
function staffAttempt(): boolean {
  return sessionStorage.getItem(PROMPT_KEY) === "staff";
}

/**
 * True once the staff entry has already used its one visible attempt, so a
 * second empty-handed answer becomes the error screen rather than a loop.
 */
function staffVisibleAttempt(): boolean {
  return sessionStorage.getItem(STAFF_KEY) === "1";
}

function rememberStaffVisibleAttempt(): void {
  try {
    sessionStorage.setItem(STAFF_KEY, "1");
  } catch {
    // Blocked storage cannot remember; one extra attempt is still bounded.
  }
}

/**
 * True when this tab has already been forwarded to the workspace for the same
 * reason, so a second forward would only repeat it.
 */
function workspaceForward(): boolean {
  return sessionStorage.getItem(WORKSPACE_KEY) === "1";
}

function rememberWorkspaceForward(): void {
  try {
    sessionStorage.setItem(WORKSPACE_KEY, "1");
  } catch {
    // Blocked storage cannot remember, and a forward is still the right answer.
  }
}

/** Remembers that this tab has just signed out (see SIGNED_OUT_KEY). */
export function rememberSignedOut(): void {
  try {
    sessionStorage.setItem(SIGNED_OUT_KEY, "1");
  } catch {
    // Blocked storage cannot remember; the usual sign-in path still works.
  }
}

/**
 * The workspace address to go to when this tab has just signed out, or "" when
 * it has not (or this deployment has no workspace address).
 */
export function signedOutWorkspaceUrl(): string {
  return justSignedOut() ? authWorkspaceUrl() : "";
}

/** Goes to the workspace for good, using up the "just signed out" mark. */
export function leaveForWorkspace(url: string): void {
  forgetSignedOut();
  window.location.replace(url);
}

function justSignedOut(): boolean {
  try {
    return sessionStorage.getItem(SIGNED_OUT_KEY) === "1";
  } catch {
    return false;
  }
}

function forgetSignedOut(): void {
  try {
    sessionStorage.removeItem(SIGNED_OUT_KEY);
  } catch {
    // Blocked storage has nothing to forget.
  }
}

function forgetWorkspaceForward(): void {
  try {
    sessionStorage.removeItem(WORKSPACE_KEY);
  } catch {
    // Blocked storage has nothing to forget.
  }
}

/* ---------- sign out here, then everywhere ---------- */

/**
 * Forgets the sign-in that was in flight (verifier, state, the page it would
 * have returned to), so the next person to sign in on this browser starts
 * clean and is never sent back to the previous person's page.
 */
export function forgetSignInState(): void {
  pendingSession = null;
  for (const key of [
    VERIFIER_KEY,
    STATE_KEY,
    PROMPT_KEY,
    RETURN_KEY,
    WORKSPACE_KEY,
    STAFF_KEY,
  ]) {
    try {
      sessionStorage.removeItem(key);
    } catch {
      // Blocked storage has nothing to forget.
    }
  }
}

/**
 * Ends the sign-in when the deployment does not use the GreenHill auth flow:
 * the ISMP login is ended on the server, and so is the central auth session
 * when one is configured. Neither failing stops the person leaving, so this
 * never throws.
 */
export async function endLegacySession(): Promise<void> {
  const csrf = csrfToken();
  try {
    await fetch(`${API_BASE_URL}/auth/logout/`, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        ...(csrf ? { "X-CSRFToken": csrf } : {}),
      },
    });
  } catch {
    // The page is left either way.
  }
  const authUrl = (import.meta.env.VITE_AUTH_API_URL || "").trim();
  if (!authUrl) return;
  try {
    await fetch(`${authUrl.replace(/\/$/, "")}/auth/logout/`, {
      method: "POST",
      credentials: "include",
    });
  } catch {
    // The auth service being offline must not keep anyone signed in here.
  }
}

/**
 * Ends the ISMP session and says where auth ends the rest.
 *
 * The answer names auth's sign-out page, which is what signs the person out of
 * every system: it revokes each application's tokens. No token travels in that
 * address.
 */
export async function endSession(): Promise<string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const csrf = csrfToken();
  if (csrf) headers["X-CSRFToken"] = csrf;

  const response = await fetch(`${API_BASE_URL}/auth/logout/`, {
    method: "POST",
    credentials: "same-origin",
    headers,
  });
  if (!response.ok) {
    throw new Error(
      "Could not end the GreenHill sign-in session. Please try again."
    );
  }

  const data = (await response.json()) as { logout_url?: unknown };
  const raw = typeof data.logout_url === "string" ? data.logout_url : "";
  return globalSignOutUrl(raw);
}

/**
 * Refuses anything but auth's own sign-out page: signing out everywhere means
 * leaving for auth, so an answer pointing anywhere else is a bug (or a tampered
 * reply) and must not be followed.
 */
function globalSignOutUrl(raw: string): string {
  let target: URL;
  let authOrigin = "";
  try {
    target = new URL(raw || `${AUTH_API_URL}/o/logout/`);
  } catch {
    throw new Error("The GreenHill sign-out address is not allowed.");
  }
  try {
    authOrigin = new URL(AUTH_API_URL).origin;
  } catch {
    authOrigin = "";
  }
  if (!/^https?:$/.test(target.protocol) || (authOrigin && target.origin !== authOrigin)) {
    throw new Error("The GreenHill sign-out address is not allowed.");
  }
  return target.toString();
}
