import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AUTH_LOGIN_URL,
  ISMP_SYSTEM_NAME,
  fetchAuthStatus,
} from '../api/auth';
import { fetchSession, isSsoEnabled } from '../api/sso';
import { isRequestCancelled } from '../api/client';
import {
  EMPTY_WORK_CONTEXT,
  fetchWorkContext,
  switchWorkContext,
  type WorkContext,
} from '../api/context';
import { CONTEXT_STALE_EVENT, forgetContext } from '../api/contextHandle';
import { displayRoleForContext } from '../utils/workContext';
import {
  changePassword as changePasswordRequest,
  fetchProfile,
  fetchProfileSessions,
  revokeProfileSession,
  updateProfile as updateProfileRequest,
} from '../api/ismp';
import type {
  ActiveContextDto,
  PasswordChange,
  PasswordChangeResult,
  ProfileDto,
  ProfileUpdate,
  UserSessionDto,
} from '../api/types';
import { permissionsFor, type Permission } from '../utils/permissions';
import {
  forgetSignedIn,
  hasSignedInBefore,
  rememberSignedIn,
} from '../utils/returningUser';

export interface UserProfile {
  fullName: string;
  username: string;
  email: string;
  phone: string;
  campus: string;
  department: string;
  role: string;
  bio: string;
  avatar: string;
}

/** Empty on purpose: the signed-in user always comes from central auth. */
const DEFAULT_PROFILE: UserProfile = {
  fullName: '',
  username: '',
  email: '',
  phone: '',
  campus: '',
  department: '',
  role: '',
  bio: '',
  avatar: '',
};

/** What central auth is the authority on: who the person is, their role, photo. */
function identityFromAuth(user: {
  name: string;
  email: string;
  role: string;
  picture?: string;
}): Partial<UserProfile> {
  const identity: Partial<UserProfile> = {
    fullName: user.name,
    email: user.email,
    username: user.email.split('@')[0],
    role: user.role,
  };
  // A person with no photo has no `picture`, and then the initials drawn from
  // the name are the avatar: nothing is copied over, and the row read from the
  // backend decides what is shown.
  if (user.picture) identity.avatar = user.picture;
  return identity;
}

export interface UserContextValue {
  profile: UserProfile;
  /**
   * Raw `GET /profile/` payload. Carries the account facts the profile and
   * settings screens show (role, 2FA, login alerts, last login, password
   * change date, notification preferences).
   */
  dto: ProfileDto | null;
  /** Devices the user is signed in on (`GET /profile/sessions/`). */
  sessions: UserSessionDto[];
  isLoading: boolean;
  isSaving: boolean;
  /** Set when the last backend call failed; the local data stays usable. */
  syncError: string | null;
  /** Whether central auth says a user is currently signed in. */
  isLoggedIn: boolean;
  /**
   * Whether this browser signed in before. Set only after auth confirmed a
   * session, and cleared when one ends, so a first visit never draws a frame it
   * has no reason to promise and the frame is never filled in from the flag.
   */
  returningUser: boolean;
  /** True until auth has answered "who is signed in?". */
  isAuthChecking: boolean;
  accessDenied: boolean;
  /** Short message when the sign-in service could not confirm who is signed in. */
  authError: string | null;
  /** True when `GET /profile/` answered for a different account than auth's. */
  profileMismatch: boolean;
  updateProfile: (patch: Partial<UserProfile>) => void;
  replaceProfile: (next: UserProfile) => void;
  resetProfile: () => void;
  signIn: () => void;
  signOut: () => void;
  /** PATCHes the backend with the writable fields, then updates the local copy. */
  saveProfile: (patch: Partial<UserProfile>) => Promise<boolean>;
  /** Re-reads the profile and the signed-in devices. */
  refresh: () => Promise<void>;
  /** Re-asks central auth who is signed in, then re-reads the profile. */
  refreshAuth: () => Promise<void>;
  /**
   * Re-reads the name and photo auth holds, at most once every five minutes, so
   * a change made in auth reaches the header without a new sign-in.
   */
  syncIdentity: () => Promise<void>;
  /** Starts the sign-in check again from scratch, with a fresh attempt budget. */
  retrySignIn: () => Promise<void>;
  revokeSession: (id: number) => Promise<boolean>;
  changePassword: (payload: PasswordChange) => Promise<PasswordChangeResult>;
  initials: string;
  /**
   * The systems auth says this account may open, by auth's own names. Empty
   * when the deployment does not report them, and the app switcher then offers
   * the workspace only.
   */
  systems: string[];
  /**
   * The role and place this account is working as, and everything it may switch
   * to. Empty and not switchable while the deployment does not run the context
   * engine, which is when the account keeps its single role.
   */
  workContext: WorkContext;
  /** True while a switch is in flight, so the switcher can hold its buttons. */
  isSwitchingContext: boolean;
  /** Moves the account to one assignment; the reason is returned on failure. */
  switchContext: (
    roleCode: string,
    placementId: number | null
  ) => Promise<SwitchContextResult>;
  /** What the signed-in user may do, derived from their session role. */
  permissions: Permission[];
  can: (permission: Permission) => boolean;
}

/** What a switch did: the new context, or why it could not be made. */
export type SwitchContextResult =
  | { ok: true; context: ActiveContextDto }
  | { ok: false; message: string };

export const UserContext = createContext<UserContextValue | undefined>(
  undefined
);

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'GH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** `GET /profile/` (snake_case) → the shape the UI renders. */
export function dtoToProfile(dto: ProfileDto): UserProfile {
  return {
    fullName: dto.full_name || '',
    username: dto.username || '',
    email: dto.email || '',
    phone: dto.phone || '',
    campus: dto.campus_name ?? '',
    department: dto.department_name ?? '',
    role: dto.role || '',
    bio: dto.bio || '',
    avatar: dto.avatar || '',
  };
}

/** The UI shape → the `PATCH /profile/` body. */
/**
 * Turns the local profile shape into the PATCH body. Campus, department and role
 * are set by an administrator (`forbidden_profile_changes` on the backend), so
 * they are never sent.
 */
function profileToPatch(patch: Partial<UserProfile>): ProfileUpdate {
  const body: ProfileUpdate = {};
  if (patch.fullName !== undefined) body.full_name = patch.fullName;
  if (patch.username !== undefined) body.username = patch.username;
  if (patch.email !== undefined) body.email = patch.email;
  if (patch.phone !== undefined) body.phone = patch.phone;
  if (patch.bio !== undefined) body.bio = patch.bio;
  if (patch.avatar !== undefined) body.avatar = patch.avatar;
  return body;
}

function messageFor(error: unknown, fallback: string): string {
  const detail = (error as { response?: { data?: { detail?: string } } })
    ?.response?.data?.detail;
  return typeof detail === 'string' ? detail : fallback;
}

/**
 * `GET /profile/` must answer for the account auth just reported. If it ever
 * answers for a different account, the two identities would be blended on
 * screen, so auth's identity wins and the other profile is never shown.
 */
function belongsToOtherAccount(
  dto: ProfileDto,
  signedIn: Partial<UserProfile>
): boolean {
  const signedInEmail = (signedIn.email ?? '').trim().toLowerCase();
  const profileEmail = (dto.email ?? '').trim().toLowerCase();
  if (!signedInEmail || !profileEmail) return false;
  return signedInEmail !== profileEmail;
}

export const AUTH_UNREACHABLE =
  "We can't reach ISMP right now. Check your connection and try again.";

/**
 * How many times in a row the session may be asked before the page reports the
 * outage instead of asking again. Two is enough to ride out a dropped packet,
 * and few enough that a broken backend cannot bounce the browser between ISMP
 * and auth for ever.
 */
const MAX_SESSION_CHECKS = 2;

/** A short pause before the second check, so a blip is not called an outage. */
const RETRY_DELAY_MS = 600;

/**
 * How long the name and photo are trusted before auth is asked again. They are
 * copied from auth, so a change made there has to reach the header without a new
 * sign-in; the window is what stops every return to the tab costing a request.
 */
const IDENTITY_REFRESH_MS = 5 * 60 * 1000;

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [dto, setDto] = useState<ProfileDto | null>(null);
  const [sessions, setSessions] = useState<UserSessionDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  /** The systems the session reports, for the header's app switcher. */
  const [systems, setSystems] = useState<string[]>([]);
  /** The role and place this account works as, when contexts are in use. */
  const [workContext, setWorkContext] = useState<WorkContext>(
    EMPTY_WORK_CONTEXT
  );
  const [isSwitchingContext, setIsSwitchingContext] = useState(false);
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  /** A flag only, so the next visit can draw the app frame at once. */
  const [returningUser, setReturningUser] = useState<boolean>(hasSignedInBefore);
  const [accessDenied, setAccessDenied] = useState(false);
  /** Set when the sign-in service could not confirm who is using the app. */
  const [authError, setAuthError] = useState<string | null>(null);
  /** Set when `GET /profile/` answered for an account other than the signed-in one. */
  const [profileMismatch, setProfileMismatch] = useState(false);
  /**
   * Local edits (campus/department defaults, a freshly picked avatar) must not
   * be clobbered by the next backend read, so they are remembered here.
   */
  const localEdits = useRef<Partial<UserProfile>>({});
  /** Name, email and role given by central auth. Always wins over the ISMP backend. */
  const authIdentity = useRef<Partial<UserProfile>>({});
  /** Requests still in flight, so leaving the page can cancel every one of them. */
  const inFlight = useRef(new Set<AbortController>());
  /** False once the provider is gone: nothing may touch state after that. */
  const isMounted = useRef(true);
  /** Session checks that failed one after another, so a loop is stopped. */
  const failedChecks = useRef(0);
  /** The pause before the second check, cancelled if the page goes away. */
  const retryTimer = useRef<number | undefined>(undefined);
  /** The current auth check, so the delayed second attempt can call it. */
  const refreshAuthRef = useRef<() => Promise<void>>(async () => {});
  /** The current identity sync, so the tab-return listener can call it. */
  const syncIdentityRef = useRef<() => Promise<void>>(async () => {});
  /** When the name and photo were last taken from auth. */
  const identityCheckedAt = useRef(Date.now());

  /** True while the given request is still allowed to update state. */
  const isLive = useCallback(
    (signal?: AbortSignal) => isMounted.current && !signal?.aborted,
    []
  );

  const startRequest = useCallback(() => {
    const controller = new AbortController();
    inFlight.current.add(controller);
    return controller;
  }, []);

  const finishRequest = useCallback((controller: AbortController) => {
    inFlight.current.delete(controller);
  }, []);

  const refresh = useCallback(async () => {
    if (!isMounted.current) return;
    const controller = startRequest();
    const { signal } = controller;
    setIsLoading(true);
    try {
      const [nextDto, nextSessions] = await Promise.all([
        fetchProfile(signal),
        fetchProfileSessions(signal).catch(() => [] as UserSessionDto[]),
      ]);
      if (!isLive(signal)) return;
      if (belongsToOtherAccount(nextDto, authIdentity.current)) {
        // The backend answered for another account: keep auth's identity and
        // never blend both.
        localEdits.current = {};
        setDto(null);
        setSessions([]);
        setProfile({ ...DEFAULT_PROFILE, ...authIdentity.current });
        setProfileMismatch(true);
        setSyncError(null);
        return;
      }
      setDto(nextDto);
      setSessions(nextSessions);
      setProfile({
        ...dtoToProfile(nextDto),
        ...authIdentity.current,
        ...localEdits.current,
      });
      setProfileMismatch(false);
      setSyncError(null);
    } catch (error) {
      if (!isLive(signal) || isRequestCancelled(error, signal)) return;
      const responseStatus = (
        error as { response?: { status?: number } }
      )?.response?.status;
      if (responseStatus === 403 && isSsoEnabled()) {
        // Signed in, but the account may not open ISMP: there is no token to
        // clear, only the notice to show, and the session stays intact.
        setAccessDenied(true);
        setIsLoggedIn(false);
        // The session is over as far as this app is concerned: the next visit
        // starts from the blank page rather than a frame it cannot fill.
        forgetSignedIn();
        setReturningUser(false);
        setSyncError("You don't have access to ISMP. Contact your administrator.");
        return;
      }
      setSyncError(
        messageFor(error, 'Could not reach the server. Showing saved data.')
      );
    } finally {
      finishRequest(controller);
      if (isLive(signal)) setIsLoading(false);
    }
  }, [finishRequest, isLive, startRequest]);

  /**
   * Re-reads what the account may work as, and what it is working as now.
   *
   * A deployment that does not run the context engine answers `operational:
   * false`, and the header then keeps the single role it has always shown. A
   * failure is swallowed on purpose: the switcher is a convenience, and nothing
   * else on the page depends on it.
   */
  const loadWorkContext = useCallback(async () => {
    if (!isMounted.current || !isSsoEnabled()) return;
    try {
      const next = await fetchWorkContext();
      if (isMounted.current) setWorkContext(next);
    } catch {
      // Nothing to offer, so nothing changes.
    }
  }, []);

  /**
   * Asks central auth who is signed in (no one signed in → go to sign-in), then
   * re-reads the profile for that account so the two can be compared.
   */
  const refreshAuth = useCallback(async () => {
    if (!isMounted.current) return;
    // A manual retry supersedes the delayed second check.
    if (retryTimer.current !== undefined) {
      window.clearTimeout(retryTimer.current);
      retryTimer.current = undefined;
    }
    setIsAuthChecking(true);
    setAuthError(null);

    if (isSsoEnabled()) {
      const controller = startRequest();
      const { signal } = controller;
      try {
        // The ISMP backend keeps the tokens; this only asks who they belong to,
        // and renews the access token quietly when it is nearly spent.
        const session = await fetchSession(signal);
        if (session.state === 'aborted' || !isLive(signal)) return;

        if (session.state === 'signed-in') {
          failedChecks.current = 0;
          authIdentity.current = identityFromAuth(session.user);
          setProfile((prev) => ({ ...prev, ...authIdentity.current }));
          setSystems(session.user.systems);
          // The session already names the role and place, so the header can
          // show them on the first paint; the options come from the context
          // read below, which is the only place that knows what else there is.
          setWorkContext((prev) => ({
            ...prev,
            active: session.user.context ?? null,
          }));
          void loadWorkContext();
          // The session answer carries the name and photo, so the window starts
          // again from here.
          identityCheckedAt.current = Date.now();
          setIsLoggedIn(true);
          setAccessDenied(false);
          setIsAuthChecking(false);
          // The session is real, so the next visit may draw the frame at once.
          rememberSignedIn();
          setReturningUser(true);
          // Read again now that the identity is known.
          void refresh();
          return;
        }

        if (session.state === 'signed-out') {
          // Nobody is signed in here, and this app never goes looking for a
          // session at auth by itself: "/" is the public page, and only the
          // staff entry (/signin) asks auth. A staff page reached without a
          // session is handed to "/" by `StaffAuthGate`.
          setSystems([]);
          setWorkContext(EMPTY_WORK_CONTEXT);
          setIsLoggedIn(false);
          setIsAuthChecking(false);
          return;
        }

        failedChecks.current += 1;
        if (failedChecks.current < MAX_SESSION_CHECKS) {
          // Ask once more before reporting an outage: a sleeping laptop or a
          // dropped packet is not the same as an ISMP that cannot be reached.
          // The screen stays up meanwhile, so this second attempt is invisible.
          retryTimer.current = window.setTimeout(() => {
            retryTimer.current = undefined;
            void refreshAuthRef.current();
          }, RETRY_DELAY_MS);
          return;
        }
        // Twice in a row is an outage, not a blip: stop asking and say so.
        setIsLoggedIn(false);
        setAuthError(AUTH_UNREACHABLE);
        setSyncError(AUTH_UNREACHABLE);
        setIsAuthChecking(false);
      } finally {
        finishRequest(controller);
      }
      return;
    }

    const controller = startRequest();
    const { signal } = controller;
    try {
      const status = await fetchAuthStatus(signal);
      // A cancelled check (page closed) says nothing about who is signed in.
      if (status.state === 'aborted' || !isLive(signal)) return;

      if (status.state === 'signed-out') {
        window.location.replace(AUTH_LOGIN_URL);
        return;
      }
      if (status.state === 'unreachable') {
        setIsLoggedIn(false);
        setAuthError(AUTH_UNREACHABLE);
        setSyncError(AUTH_UNREACHABLE);
        setIsAuthChecking(false);
        // Show whatever the backend holds, so the rest of the app still works.
        void refresh();
        return;
      }
      if (!status.user.authorized_systems.includes(ISMP_SYSTEM_NAME)) {
        window.location.replace(`${AUTH_LOGIN_URL}/workspaces`);
        return;
      }

      authIdentity.current = identityFromAuth(status.user);
      setProfile((prev) => ({ ...prev, ...authIdentity.current }));
      setSystems(status.user.authorized_systems ?? []);
      setIsLoggedIn(true);
      setIsAuthChecking(false);
      rememberSignedIn();
      setReturningUser(true);
      // Read again now that the identity is known: the first read may have been
      // answered before auth replied.
      void refresh();
    } finally {
      finishRequest(controller);
    }
  }, [finishRequest, isLive, loadWorkContext, refresh, startRequest]);

  useEffect(() => {
    refreshAuthRef.current = refreshAuth;
  }, [refreshAuth]);

  /**
   * Asks auth who is signed in and re-reads the profile, at most once every five
   * minutes.
   *
   * Auth owns the name and the photo, and ISMP only copies them, so this is what
   * makes a change made in auth appear here without signing out. It is called
   * when the tab is returned to and when the settings screen opens; the window
   * is the "at most every five minutes" the copy is allowed to lag by.
   */
  const syncIdentity = useCallback(async () => {
    if (!isMounted.current) return;
    // Without the server-side session there is no profile to re-read from auth.
    if (!isSsoEnabled()) return;
    if (Date.now() - identityCheckedAt.current < IDENTITY_REFRESH_MS) return;
    identityCheckedAt.current = Date.now();

    const controller = startRequest();
    const { signal } = controller;
    try {
      const session = await fetchSession(signal);
      if (session.state !== 'signed-in' || !isLive(signal)) return;
      authIdentity.current = identityFromAuth(session.user);
      setProfile((prev) => ({ ...prev, ...authIdentity.current }));
      setSystems(session.user.systems);
      // A placement added or withdrawn in the meantime reaches the switcher
      // here, on the same five-minute clock as the rest of the identity.
      void loadWorkContext();
      // The backend has just refreshed its own copy from auth, so the row it
      // answers with now carries the new name and photo.
      void refresh();
    } finally {
      finishRequest(controller);
    }
  }, [finishRequest, isLive, loadWorkContext, refresh, startRequest]);

  useEffect(() => {
    syncIdentityRef.current = syncIdentity;
  }, [syncIdentity]);

  /**
   * A page restored from the browser's back-forward cache is not mounted again,
   * so the session it drew is not checked again either. Someone who signed out
   * in between would be looking at their own ticket list from the cache, so the
   * session is asked once more and `StaffAuthGate` hands a browser without one
   * to "/" (the public page).
   */
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      void refreshAuthRef.current();
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  /**
   * Coming back to the tab is the moment a name or photo edited in auth should
   * catch up, so the identity is re-read then -- no more often than the window
   * `syncIdentity` keeps.
   */
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      void syncIdentityRef.current();
    };
    document.addEventListener('visibilitychange', onVisible);
    // A window that already had focus (a second monitor, say) never fires
    // visibilitychange, so the return is heard here as well.
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, []);

  /** What every "Try again" does: a clean attempt, with a new budget. */
  const retrySignIn = useCallback(async () => {
    failedChecks.current = 0;
    setAuthError(null);
    await refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    isMounted.current = true;
    void refreshAuth();
    // Leaving the page cancels whatever auth or the profile is still doing, so
    // nothing can try to update state after unmount.
    return () => {
      isMounted.current = false;
      if (retryTimer.current !== undefined) {
        window.clearTimeout(retryTimer.current);
        retryTimer.current = undefined;
      }
      for (const controller of inFlight.current) controller.abort();
      inFlight.current.clear();
    };
  }, [refreshAuth]);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    localEdits.current = { ...localEdits.current, ...patch };
    setProfile((prev) => ({ ...prev, ...patch }));
  }, []);

  const replaceProfile = useCallback((next: UserProfile) => {
    localEdits.current = { ...localEdits.current, ...next };
    setProfile(next);
  }, []);

  const resetProfile = useCallback(() => {
    localEdits.current = {};
    setProfile({ ...DEFAULT_PROFILE, ...authIdentity.current });
  }, []);

  const saveProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      setIsSaving(true);
      // Apply locally first so the form feels instant, then confirm remotely.
      updateProfile(patch);
      try {
        const nextDto = await updateProfileRequest(profileToPatch(patch));
        if (belongsToOtherAccount(nextDto, authIdentity.current)) {
          // Same guard as `refresh`: never adopt a response for another account.
          localEdits.current = {};
          setDto(null);
          setProfile({ ...DEFAULT_PROFILE, ...authIdentity.current });
          setProfileMismatch(true);
          return false;
        }
        setDto(nextDto);
        setProfile({
          ...dtoToProfile(nextDto),
          ...authIdentity.current,
          ...localEdits.current,
        });
        setSyncError(null);
        return true;
      } catch (error) {
        setSyncError(messageFor(error, 'Could not save your profile.'));
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [updateProfile]
  );

  const revokeSession = useCallback(async (id: number) => {
    try {
      await revokeProfileSession(id);
      setSessions((prev) => prev.filter((item) => item.id !== id));
      return true;
    } catch (error) {
      setSyncError(messageFor(error, 'Could not sign that device out.'));
      return false;
    }
  }, []);

  const changePassword = useCallback(
    async (payload: PasswordChange) => {
      const result = await changePasswordRequest(payload);
      setDto((prev) =>
        prev
          ? { ...prev, password_changed_at: result.password_changed_at }
          : prev
      );
      return result;
    },
    []
  );

  const signIn = useCallback(() => {
    setIsLoggedIn(true);
    rememberSignedIn();
    setReturningUser(true);
  }, []);

  const signOut = useCallback(() => {
    setIsLoggedIn(false);
    setSystems([]);
    setWorkContext(EMPTY_WORK_CONTEXT);
    // The handle belongs to the account that just left: the next person to sign
    // in on this tab must not present it.
    forgetContext();
    forgetSignedIn();
    setReturningUser(false);
  }, []);

  /**
   * Moves the account to one of its assignments.
   *
   * The switch is the server's decision: it checks the role and the place
   * against what the account holds and answers with the context it settled on.
   * The session payload is then re-read, because everything scoped to the old
   * place — the queues, the badges — belongs to somebody else now.
   */
  const switchContext = useCallback(
    async (
      roleCode: string,
      placementId: number | null
    ): Promise<SwitchContextResult> => {
      setIsSwitchingContext(true);
      try {
        const context = await switchWorkContext(roleCode, placementId);
        if (isMounted.current) {
          setWorkContext((prev) => ({ ...prev, active: context }));
        }
        void refresh();
        // The chosen role may have more than the one placement, and a default
        // may have moved, so the list is re-read rather than guessed at.
        void loadWorkContext();
        return { ok: true, context };
      } catch (error) {
        return {
          ok: false,
          message: messageFor(
            error,
            'Could not change the role you work as. Please try again.'
          ),
        };
      } finally {
        if (isMounted.current) setIsSwitchingContext(false);
      }
    },
    [loadWorkContext, refresh]
  );

  /**
   * A handle refused as out of date means another tab or device switched; the
   * live context is re-read so this tab stops describing a role it is no longer
   * working as.
   */
  useEffect(() => {
    const onStale = () => {
      void loadWorkContext();
      void refresh();
    };
    window.addEventListener(CONTEXT_STALE_EVENT, onStale);
    return () => window.removeEventListener(CONTEXT_STALE_EVENT, onStale);
  }, [loadWorkContext, refresh]);

  // The engine's role code names the job differently from every guard in this
  // app ("ismp.action_officer" is the Campus Action Officer here), so the
  // active context wins over the role auth reported: what a person may do is
  // what they are working as.
  const activeRole = displayRoleForContext(workContext.active);
  const effectiveProfile = useMemo(
    () =>
      activeRole && activeRole !== profile.role
        ? { ...profile, role: activeRole }
        : profile,
    [activeRole, profile]
  );
  const permissions = useMemo(
    () => permissionsFor(effectiveProfile.role),
    [effectiveProfile.role]
  );
  const can = useCallback(
    (permission: Permission) => permissions.includes(permission),
    [permissions]
  );

  const value = useMemo(
    () => ({
      permissions,
      can,
      profile: effectiveProfile,
      dto,
      sessions,
      isLoading,
      isSaving,
      syncError,
      isLoggedIn,
      isAuthChecking,
      returningUser,
      accessDenied,
      authError,
      profileMismatch,
      updateProfile,
      replaceProfile,
      resetProfile,
      signIn,
      signOut,
      saveProfile,
      refresh,
      refreshAuth,
      syncIdentity,
      retrySignIn,
      revokeSession,
      changePassword,
      initials: dto?.initials || getInitials(effectiveProfile.fullName),
      systems,
      workContext,
      isSwitchingContext,
      switchContext,
    }),
    [
      permissions,
      can,
      effectiveProfile,
      dto,
      sessions,
      isLoading,
      isSaving,
      syncError,
      isLoggedIn,
      isAuthChecking,
      returningUser,
      accessDenied,
      authError,
      profileMismatch,
      updateProfile,
      replaceProfile,
      resetProfile,
      signIn,
      signOut,
      saveProfile,
      refresh,
      refreshAuth,
      syncIdentity,
      retrySignIn,
      revokeSession,
      changePassword,
      systems,
      workContext,
      isSwitchingContext,
      switchContext,
    ]
  );

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
};

/**
 * Permission check that also works outside a <UserProvider> (isolated page
 * tests). Without a provider there is no session role, so nothing is granted.
 */
export function useCan(): (permission: Permission) => boolean {
  const context = useContext(UserContext);
  return context?.can ?? (() => false);
}

export function useUser(): UserContextValue {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser must be used inside a <UserProvider>');
  }
  return context;
}

/** For chrome that may also be rendered without a session, such as the header. */
export function useOptionalUser(): UserContextValue | null {
  return useContext(UserContext) ?? null;
}