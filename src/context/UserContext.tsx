import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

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

export const CAMPUS_OPTIONS = [
  'GreenHill Main Campus',
  'GreenHill North Campus',
  'GreenHill Ridge Campus',
  'GreenHill Early Years Campus',
] as const;

const DEFAULT_PROFILE: UserProfile = {
  fullName: 'Ama Mensah',
  username: 'ama.mensah',
  email: 'ama.mensah@greenhill.edu',
  phone: '+233 24 000 0000',
  campus: 'GreenHill Main Campus',
  department: 'Administration',
  role: 'Staff',
  bio: 'Front office coordinator at GreenHill Schools.',
  avatar: '',
};

interface UserContextValue {
  profile: UserProfile;
  /** Whether a user is currently signed in. Profile data survives a sign out. */
  isLoggedIn: boolean;
  updateProfile: (patch: Partial<UserProfile>) => void;
  replaceProfile: (next: UserProfile) => void;
  resetProfile: () => void;
  signIn: () => void;
  signOut: () => void;
  initials: string;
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
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(readStoredSession);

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

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  }, []);

  const replaceProfile = useCallback((next: UserProfile) => {
    setProfile(next);
  }, []);

  const resetProfile = useCallback(() => {
    setProfile(DEFAULT_PROFILE);
  }, []);

  const signIn = useCallback(() => {
    setIsLoggedIn(true);
  }, []);

  const signOut = useCallback(() => {
    setIsLoggedIn(false);
  }, []);

  const value = useMemo(
    () => ({
      profile,
      isLoggedIn,
      updateProfile,
      replaceProfile,
      resetProfile,
      signIn,
      signOut,
      initials: getInitials(profile.fullName),
    }),
    [
      profile,
      isLoggedIn,
      updateProfile,
      replaceProfile,
      resetProfile,
      signIn,
      signOut,
    ]
  );

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
};

export function useUser(): UserContextValue {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser must be used inside a <UserProvider>');
  }
  return context;
}
