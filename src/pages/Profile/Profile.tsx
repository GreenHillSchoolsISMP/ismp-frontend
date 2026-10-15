import React, {
  ChangeEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  BadgeCheck,
  Building2,
  Camera,
  CheckCircle2,
  KeyRound,
  Laptop,
  LogIn,
  LogOut,
  Mail,
  Pencil,
  Phone,
  RotateCcw,
  Save,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import { useUser } from '../../context/UserContext';
import { dtoToProfile } from '../../context/UserContext';
import type { UserProfile } from '../../context/UserContext';
import { useCampuses, useDepartments } from '../../hooks/useCatalogue';
import { useTickets } from '../../context/AppDataContext';
import './Profile.css';

const ROLE_OPTIONS = [
  'Staff',
  'Teacher',
  'Student',
  'Parent',
  'Administrator',
] as const;

type FieldErrors = Partial<Record<keyof UserProfile, string>>;

/** `2026-10-12T09:30:00Z` → `12 Oct 2026, 09:30`. */
function formatMoment(value: string | null | undefined): string {
  if (!value) return 'Not recorded yet';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Not recorded yet';
  return parsed.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function validate(profile: UserProfile): FieldErrors {
  const next: FieldErrors = {};
  if (!profile.fullName.trim()) next.fullName = 'Full name is required';
  if (!profile.username.trim()) next.username = 'Username is required';
  if (!/^\S+@\S+\.\S+$/.test(profile.email.trim()))
    next.email = 'Enter a valid email address';
  if (!profile.campus.trim()) next.campus = 'Please choose a campus';
  return next;
}

export const Profile: React.FC = () => {
  const {
    profile,
    dto,
    sessions,
    isSaving,
    syncError,
    initials,
    isLoggedIn,
    updateProfile,
    replaceProfile,
    resetProfile,
    saveProfile,
    signIn,
    signOut,
    revokeSession,
    changePassword,
  } = useUser();
  const { tickets } = useTickets();
  const { campuses } = useCampuses();
  const { departments } = useDepartments();

  const campusOptions = useMemo(
    () => campuses.map((campus) => campus.name),
    [campuses]
  );
  const departmentOptions = useMemo(
    () => departments.map((department) => department.name),
    [departments]
  );

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    current: '',
    next: '',
    confirm: '',
  });
  const [passwordState, setPasswordState] = useState<{
    status: 'idle' | 'saving' | 'done' | 'error';
    message: string;
  }>({ status: 'idle', message: '' });
  const [sessionError, setSessionError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Keep the editable draft in step with the backend-backed profile. The
  // identity fields now arrive from GET /api/v1/profile/.
  useEffect(() => {
    if (!dto || editing) return;
    setDraft(dtoToProfile(dto));
  }, [dto, editing]);

  // Default the profile to real backend values the first time they load.
  useEffect(() => {
    if (dto) return;
    if (campusOptions.length === 0 && departmentOptions.length === 0) return;
    const patch: Partial<UserProfile> = {};
    if (!profile.campus && campusOptions[0]) patch.campus = campusOptions[0];
    if (!profile.department && departmentOptions[0]) {
      patch.department = departmentOptions[0];
    }
    if (Object.keys(patch).length === 0) return;
    updateProfile(patch);
    setDraft((prev) => ({ ...prev, ...patch }));
  }, [
    campusOptions,
    departmentOptions,
    profile.campus,
    profile.department,
    updateProfile,
    dto,
  ]);

  const stats = useMemo(
    () => ({
      total: tickets.length,
      open: tickets.filter((ticket) => ticket.status !== 'Resolved').length,
      resolved: tickets.filter((ticket) => ticket.status === 'Resolved').length,
    }),
    [tickets]
  );

  const startEditing = () => {
    setDraft(profile);
    setErrors({});
    setSaved(false);
    setEditing(true);
  };

  const cancelEditing = () => {
    setDraft(profile);
    setErrors({});
    setEditing(false);
  };

  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = event.target;
    setDraft((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
    setSaved(false);
  };

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    const next = validate(draft);
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const trimmed = { ...draft, fullName: draft.fullName.trim() };
    replaceProfile(trimmed);

    // The dropdowns hold names; the API needs the matching ids.
    const campusId = campuses.find((c) => c.name === trimmed.campus)?.id;
    const departmentId = departments.find(
      (d) => d.name === trimmed.department
    )?.id;

    void saveProfile(trimmed, {
      campusId: campusId ?? null,
      departmentId: departmentId ? Number(departmentId) : null,
    }).then((ok) => {
      if (!ok) return;
      setEditing(false);
      setSaved(true);
    });
  };

  const handlePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (passwordForm.next.length < 8) {
      setPasswordState({
        status: 'error',
        message: 'Use at least 8 characters.',
      });
      return;
    }
    if (passwordForm.next !== passwordForm.confirm) {
      setPasswordState({ status: 'error', message: 'The passwords do not match.' });
      return;
    }
    setPasswordState({ status: 'saving', message: 'Saving…' });
    try {
      const result = await changePassword({
        current_password: passwordForm.current,
        new_password: passwordForm.next,
        confirm_password: passwordForm.confirm,
      });
      setPasswordForm({ current: '', next: '', confirm: '' });
      setPasswordState({
        status: 'done',
        message: result.detail || 'Password updated.',
      });
    } catch (error) {
      const data = (
        error as { response?: { data?: Record<string, string[]> } }
      )?.response?.data;
      const first = data ? Object.values(data)[0] : undefined;
      setPasswordState({
        status: 'error',
        message:
          (Array.isArray(first) && first[0]) ||
          'Could not change your password.',
      });
    }
  };

  const handleRevoke = useCallback(
    async (id: number) => {
      setSessionError(null);
      const ok = await revokeSession(id);
      if (!ok) setSessionError('Could not sign that device out.');
    },
    [revokeSession]
  );

  const handleAvatar = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      setDraft((prev) => ({ ...prev, avatar: dataUrl }));
      if (!editing) updateProfile({ avatar: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  const handleReset = () => {
    resetProfile();
    setSaved(false);
    setEditing(false);
  };

  const handleSignOut = () => {
    signOut();
    setEditing(false);
    setSaved(false);
  };

  const handleSignIn = () => {
    signIn();
  };

  const avatarSrc = editing ? draft.avatar : profile.avatar;
  const shownName = editing ? draft.fullName : profile.fullName;
  const shownInitials = editing
    ? draft.fullName
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('') || initials
    : initials;

  return (
    <div className="page-shell profile-page">
      <AppHeader />

      <section className="profile-hero">
        <div className="profile-avatar">
          {!isLoggedIn ? (
            <UserRound size={30} aria-hidden="true" />
          ) : avatarSrc ? (
            <img src={avatarSrc} alt="" />
          ) : (
            <span className="profile-avatar__initials">{shownInitials}</span>
          )}
          {isLoggedIn && (
            <button
              type="button"
              className="profile-avatar__edit"
              aria-label="Change profile photo"
              onClick={() => fileRef.current?.click()}
            >
              <Camera size={14} />
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="profile-avatar__input"
            onChange={handleAvatar}
          />
        </div>

        {isLoggedIn ? (
          <>
            <h1 className="profile-name">{shownName}</h1>
            <p className="profile-handle">
              @{dto?.username ?? profile.username}
            </p>

            <p className="profile-email">
              <Mail size={14} aria-hidden="true" />
              {dto?.email ?? profile.email}
            </p>

            <div className="profile-tags">
              <span className="profile-tag">
                <BadgeCheck size={13} aria-hidden="true" />
                {profile.role}
              </span>
              <span className="profile-tag">
                <Building2 size={13} aria-hidden="true" />
                {profile.department}
              </span>
            </div>
          </>
        ) : (
          <>
            <h1 className="profile-name">Not signed in</h1>
            <p className="profile-handle">Sign in to view your account details.</p>
          </>
        )}

        <div className="profile-stats">
          <div>
            <strong>{stats.total}</strong>
            <span>Total</span>
          </div>
          <div>
            <strong>{stats.open}</strong>
            <span>Open</span>
          </div>
          <div>
            <strong>{stats.resolved}</strong>
            <span>Resolved</span>
          </div>
        </div>
      </section>

      {isLoggedIn && (
        <>
          {saved && !editing && (
            <p className="profile-saved" role="status">
              <CheckCircle2 size={15} aria-hidden="true" />
              Profile updated successfully.
            </p>
          )}

          <form className="profile-form" onSubmit={handleSave} noValidate>
            <div className="profile-form__head">
              <h2>Account details</h2>
              {!editing ? (
                <button
                  type="button"
                  className="btn btn-primary profile-edit-btn"
                  onClick={startEditing}
                >
                  <Pencil size={15} aria-hidden="true" />
                  Edit
                </button>
              ) : (
                <div className="profile-form__actions">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={cancelEditing}
                  >
                    <X size={15} aria-hidden="true" />
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={isSaving}
                  >
                    <Save size={15} aria-hidden="true" />
                    {isSaving ? 'Saving…' : 'Save'}
                  </button>
                </div>
              )}
            </div>

            <div className="profile-field">
              <label htmlFor="fullName">Full name</label>
              <div className="profile-input">
                <UserRound size={17} aria-hidden="true" />
                <input
                  id="fullName"
                  name="fullName"
                  value={draft.fullName}
                  onChange={handleChange}
                  disabled={!editing}
                  className={errors.fullName ? 'has-error' : ''}
                  placeholder="Your full name"
                />
              </div>
              {errors.fullName && <p className="error-message">{errors.fullName}</p>}
            </div>

            <div className="profile-field">
              <label htmlFor="username">Username</label>
              <div className="profile-input">
                <span className="profile-input__prefix">@</span>
                <input
                  id="username"
                  name="username"
                  value={draft.username}
                  onChange={handleChange}
                  disabled={!editing}
                  className={errors.username ? 'has-error' : ''}
                  placeholder="username"
                />
              </div>
              {errors.username && (
                <p className="error-message">{errors.username}</p>
              )}
            </div>

            <div className="profile-row">
              <div className="profile-field">
                <label htmlFor="email">Email</label>
                <div className="profile-input">
                  <Mail size={17} aria-hidden="true" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={draft.email}
                    onChange={handleChange}
                    disabled={!editing}
                    className={errors.email ? 'has-error' : ''}
                    placeholder="you@greenhill.edu"
                  />
                </div>
                {errors.email && <p className="error-message">{errors.email}</p>}
              </div>

              <div className="profile-field">
                <label htmlFor="phone">Phone</label>
                <div className="profile-input">
                  <Phone size={17} aria-hidden="true" />
                  <input
                    id="phone"
                    name="phone"
                    value={draft.phone}
                    onChange={handleChange}
                    disabled={!editing}
                    placeholder="+256 ..."
                  />
                </div>
              </div>
            </div>

            <div className="profile-row">
              <div className="profile-field">
                <label htmlFor="campus">Campus</label>
                <select
                  id="campus"
                  name="campus"
                  value={draft.campus}
                  onChange={handleChange}
                  disabled={!editing}
                  className={`profile-select ${errors.campus ? 'has-error' : ''}`}
                >
                  {(campusOptions.length > 0
                    ? campusOptions
                    : [draft.campus].filter(Boolean)
                  ).map((campus) => (
                    <option key={campus} value={campus}>
                      {campus}
                    </option>
                  ))}
                </select>
                {errors.campus && <p className="error-message">{errors.campus}</p>}
              </div>

              <div className="profile-field">
                <label htmlFor="department">Department</label>
                <select
                  id="department"
                  name="department"
                  value={draft.department}
                  onChange={handleChange}
                  disabled={!editing}
                  className="profile-select"
                >
                  {(departmentOptions.length > 0
                    ? departmentOptions
                    : [draft.department].filter(Boolean)
                  ).map((department) => (
                    <option key={department} value={department}>
                      {department}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="profile-field">
              <label htmlFor="role">Role</label>
              <select
                id="role"
                name="role"
                value={draft.role}
                onChange={handleChange}
                disabled={!editing}
                className="profile-select"
              >
                {ROLE_OPTIONS.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>

            <div className="profile-field">
              <label htmlFor="bio">About</label>
              <textarea
                id="bio"
                name="bio"
                rows={3}
                value={draft.bio}
                onChange={handleChange}
                disabled={!editing}
                maxLength={240}
                placeholder="A short line about you"
              />
            </div>
          </form>

          {syncError && (
            <p className="profile-saved" role="alert">
              {syncError}
            </p>
          )}

          {/* Account security — every fact comes from GET /api/v1/profile/. */}
          <section className="profile-form profile-security">
            <div className="profile-form__head">
              <h2>
                <ShieldCheck size={16} aria-hidden="true" /> Security
              </h2>
            </div>

            <dl className="profile-facts">
              <div>
                <dt>Username</dt>
                <dd>{dto?.username ?? profile.username}</dd>
              </div>
              <div>
                <dt>Sign-in email</dt>
                <dd>{dto?.email ?? profile.email}</dd>
              </div>
              <div>
                <dt>Two-factor authentication</dt>
                <dd>{dto?.two_factor ? 'Enabled' : 'Not enabled'}</dd>
              </div>
              <div>
                <dt>Login alerts</dt>
                <dd>{dto?.login_alerts ? 'On' : 'Off'}</dd>
              </div>
              <div>
                <dt>Last signed in</dt>
                <dd>{formatMoment(dto?.last_login_at)}</dd>
              </div>
              <div>
                <dt>Password last changed</dt>
                <dd>{formatMoment(dto?.password_changed_at)}</dd>
              </div>
            </dl>
          </section>

          {/* Devices the account is signed in on. */}
          <section className="profile-form profile-sessions">
            <div className="profile-form__head">
              <h2>
                <Laptop size={16} aria-hidden="true" /> Active devices
              </h2>
            </div>

            {sessionError && (
              <p className="error-message" role="alert">
                {sessionError}
              </p>
            )}

            <ul className="profile-devices">
              {sessions.length === 0 && (
                <li className="profile-device profile-device--empty">
                  No other devices are signed in.
                </li>
              )}
              {sessions.map((session) => (
                <li key={session.id} className="profile-device">
                  <span className="profile-device__icon" aria-hidden="true">
                    <Laptop size={16} />
                  </span>
                  <span className="profile-device__meta">
                    <span className="profile-device__name">{session.device}</span>
                    <span className="profile-device__network">
                      {session.network} · {formatMoment(session.last_active)}
                    </span>
                  </span>
                  {session.is_current ? (
                    <span className="profile-device__badge">This device</span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost profile-device__revoke"
                      onClick={() => void handleRevoke(session.id)}
                    >
                      Sign out
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {/* Password change — POST /api/v1/profile/password/. */}
          <section className="profile-form profile-password">
            <div className="profile-form__head">
              <h2>
                <KeyRound size={16} aria-hidden="true" /> Change password
              </h2>
            </div>

            <form onSubmit={handlePassword} noValidate>
              <div className="profile-field">
                <label htmlFor="currentPassword">Current password</label>
                <input
                  id="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  value={passwordForm.current}
                  onChange={(event) =>
                    setPasswordForm((prev) => ({
                      ...prev,
                      current: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="profile-row">
                <div className="profile-field">
                  <label htmlFor="newPassword">New password</label>
                  <input
                    id="newPassword"
                    type="password"
                    autoComplete="new-password"
                    value={passwordForm.next}
                    onChange={(event) =>
                      setPasswordForm((prev) => ({
                        ...prev,
                        next: event.target.value,
                      }))
                    }
                  />
                </div>

                <div className="profile-field">
                  <label htmlFor="confirmPassword">Confirm new password</label>
                  <input
                    id="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    value={passwordForm.confirm}
                    onChange={(event) =>
                      setPasswordForm((prev) => ({
                        ...prev,
                        confirm: event.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              {passwordState.status !== 'idle' && (
                <p
                  className={
                    passwordState.status === 'error'
                      ? 'error-message'
                      : 'profile-saved'
                  }
                  role={passwordState.status === 'error' ? 'alert' : 'status'}
                >
                  {passwordState.message}
                </p>
              )}

              <button
                type="submit"
                className="btn btn-primary"
                disabled={passwordState.status === 'saving'}
              >
                <KeyRound size={15} aria-hidden="true" />
                {passwordState.status === 'saving' ? 'Saving…' : 'Update password'}
              </button>
            </form>
          </section>
        </>
      )}

      <div className="profile-footer">
        {isLoggedIn && (
          <button type="button" className="btn btn-ghost" onClick={handleReset}>
            <RotateCcw size={15} aria-hidden="true" />
            Reset to defaults
          </button>
        )}
        {isLoggedIn ? (
          <button
            type="button"
            className="btn btn-danger"
            onClick={handleSignOut}
          >
            <LogOut size={15} aria-hidden="true" />
            Sign out
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSignIn}
          >
            <LogIn size={15} aria-hidden="true" />
            Sign in
          </button>
        )}
      </div>

      <BottomNav />
    </div>
  );
};

export default Profile;
