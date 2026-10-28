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
  changePassword as changePasswordRequest,
  fetchProfile,
  fetchProfileSessions,
  revokeProfileSession,
  updateProfile as updateProfileRequest,
} from '../api/ismp';
import type {
  PasswordChange,
  PasswordChangeResult,
  ProfileDto,
  ProfileUpdate,
  UserSessionDto,
} from '../api/types';
import { permissionsFor, type Permission } from '../utils/permissions';

const STORAGE_KEY = 'ismp.user';
const SESSION_KEY = 'ismp.session';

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

const DEFAULT_PROFILE: UserProfile = {
  fullName: 'Okello John',
  username: 'okello.john',
  email: 'okello.john@greenhill.edu',
  phone: '+256 72 000 0000',
  campus: '',
  department: '',
  role: 'Staff',
  bio: 'Front office coordinator at GreenHill Schools.',
  avatar: '',
};

/**
 * The profile stores campus and department by **name** everywhere in the UI,
 * while the API talks about them by id. Callers can pass the ids alongside so
 * the PATCH payload stays valid without changing the display shape.
 */
export interface ProfileRelationIds {
  campusId?: number | null;
  departmentId?: number | null;
}

interface UserContextValue {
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
  /**
   * Whether a user is currently signed in. Profile data survives a sign out —
   * this flag only controls whether the identity is rendered.
   */
  isLoggedIn: boolean;
  updateProfile: (patch: Partial<UserProfile>) => void;
  replaceProfile: (next: UserProfile) => void;
  resetProfile: () => void;
  signIn: () => void;
  signOut: () => void;
  /** PATCHes the backend, then updates the local copy. */
  saveProfile: (
    patch: Partial<UserProfile>,
    ids?: ProfileRelationIds
  ) => Promise<boolean>;
  /** Re-reads the profile and the signed-in devices. */
  refresh: () => Promise<void>;
  revokeSession: (id: number) => Promise<boolean>;
  changePassword: (payload: PasswordChange) => Promise<PasswordChangeResult>;
  initials: string;
  /** What the signed-in user is allowed to do (mocked for now). */
  permissions: Permission[];
  can: (permission: Permission) => boolean;
}

const UserContext = createContext<UserContextValue | undefined>(undefined);

function readStoredProfile(): UserProfile {
  if (typeof window === 'undefined') return DEFAULT_PROFILE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return { ...DEFAULT_PROFILE, ...parsed };
  } catch {
    return DEFAULT_PROFILE;
  }
}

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
    role: dto.role || 'Staff',
    bio: dto.bio || '',
    avatar: dto.avatar || '',
  };
}

/** The UI shape → the `PATCH /profile/` body. */
function profileToPatch(
  patch: Partial<UserProfile>,
  ids?: ProfileRelationIds
): ProfileUpdate {
  const body: ProfileUpdate = {};
  if (patch.fullName !== undefined) body.full_name = patch.fullName;
  if (patch.username !== undefined) body.username = patch.username;
  if (patch.email !== undefined) body.email = patch.email;
  if (patch.phone !== undefined) body.phone = patch.phone;
  if (patch.role !== undefined) body.role = patch.role;
  if (patch.bio !== undefined) body.bio = patch.bio;
  if (patch.avatar !== undefined) body.avatar = patch.avatar;
  if (ids?.campusId !== undefined) body.campus = ids.campusId;
  if (ids?.departmentId !== undefined) body.department = ids.departmentId;
  return body;
}

function messageFor(error: unknown, fallback: string): string {
  const detail = (error as { response?: { data?: { detail?: string } } })
    ?.response?.data?.detail;
  return typeof detail === 'string' ? detail : fallback;
}

function readStoredSession(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(SESSION_KEY) !== 'signed-out';
  } catch {
    return true;
  }
}

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [profile, setProfile] = useState<UserProfile>(readStoredProfile);
  const [dto, setDto] = useState<ProfileDto | null>(null);
  const [sessions, setSessions] = useState<UserSessionDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(readStoredSession);
  /**
   * Local edits (campus/department defaults, a freshly picked avatar) must not
   * be clobbered by the next backend read, so they are remembered here.
   */
  const localEdits = useRef<Partial<UserProfile>>({});

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      /* ignore storage failures */
    }
  }, [profile]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SESSION_KEY,
        isLoggedIn ? 'signed-in' : 'signed-out'
      );
    } catch {
      /* ignore storage failures */
    }
  }, [isLoggedIn]);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const [nextDto, nextSessions] = await Promise.all([
        fetchProfile(),
        fetchProfileSessions().catch(() => [] as UserSessionDto[]),
      ]);
      setDto(nextDto);
      setSessions(nextSessions);
      setProfile({ ...dtoToProfile(nextDto), ...localEdits.current });
      setSyncError(null);
    } catch (error) {
      // Offline / backend down: keep using the local copy.
      setSyncError(
        messageFor(error, 'Could not reach the server. Showing saved data.')
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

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
    setProfile(DEFAULT_PROFILE);
  }, []);

  const saveProfile = useCallback(
    async (patch: Partial<UserProfile>, ids?: ProfileRelationIds) => {
      setIsSaving(true);
      // Apply locally first so the form feels instant, then confirm remotely.
      updateProfile(patch);
      try {
        const nextDto = await updateProfileRequest(profileToPatch(patch, ids));
        setDto(nextDto);
        setProfile({ ...dtoToProfile(nextDto), ...localEdits.current });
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
  }, []);

  const signOut = useCallback(() => {
    setIsLoggedIn(false);
  }, []);

  const permissions = useMemo(() => permissionsFor(profile.role), [profile.role]);
  const can = useCallback(
    (permission: Permission) => permissions.includes(permission),
    [permissions]
  );

  const value = useMemo(
    () => ({
      permissions,
      can,
      profile,
      dto,
      sessions,
      isLoading,
      isSaving,
      syncError,
      isLoggedIn,
      updateProfile,
      replaceProfile,
      resetProfile,
      signIn,
      signOut,
      saveProfile,
      refresh,
      revokeSession,
      changePassword,
      initials: dto?.initials || getInitials(profile.fullName),
    }),
    [
      permissions,
      can,
      profile,
      dto,
      sessions,
      isLoading,
      isSaving,
      syncError,
      isLoggedIn,
      updateProfile,
      replaceProfile,
      resetProfile,
      signIn,
      signOut,
      saveProfile,
      refresh,
      revokeSession,
      changePassword,
    ]
  );

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
};

/**
 * Permission check that also works outside a <UserProvider> (isolated page
 * tests), where the mock grants apply.
 */
export function useCan(): (permission: Permission) => boolean {
  const context = useContext(UserContext);
  return context?.can ?? ((permission) => permissionsFor('').includes(permission));
}

export function useUser(): UserContextValue {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser must be used inside a <UserProvider>');
  }
  return context;
}
