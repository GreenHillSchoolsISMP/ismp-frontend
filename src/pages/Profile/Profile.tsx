import React, {
  ChangeEvent,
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
  LogIn,
  Mail,
  Phone,
  RotateCcw,
  Save,
  UserRound,
  X,
} from 'lucide-react';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import { EmailText } from '../../components/EmailText';
import { useUser } from '../../context/UserContext';
import { dtoToProfile } from '../../context/UserContext';
import type { UserProfile } from '../../context/UserContext';
import { useTickets } from '../../context/AppDataContext';
import './Profile.css';

type FieldErrors = Partial<Record<keyof UserProfile, string>>;

function validate(profile: UserProfile): FieldErrors {
  const next: FieldErrors = {};
  if (!profile.fullName.trim()) next.fullName = 'Full name is required';
  if (!profile.username.trim()) next.username = 'Username is required';
  if (!/^\S+@\S+\.\S+$/.test(profile.email.trim()))
    next.email = 'Enter a valid email address';
  return next;
}

export const Profile: React.FC = () => {
  const {
    profile,
    dto,
    isLoading,
    isSaving,
    syncError,
    initials,
    isLoggedIn,
    isAuthChecking,
    authError,
    profileMismatch,
    refresh,
    refreshAuth,
    updateProfile,
    replaceProfile,
    saveProfile,
    signIn,
  } = useUser();
  const { tickets } = useTickets();

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Keep the editable draft in step with the backend-backed profile. The
  // identity fields now arrive from GET /api/v1/profile/.
  useEffect(() => {
    if (!dto || editing) return;
    setDraft(dtoToProfile(dto));
  }, [dto, editing]);

  /** True while auth or the profile request is still in flight. */
  const isBooting = isAuthChecking || (isLoggedIn && isLoading && !dto);
  /** The profile request finished without data, so there is nothing to show. */
  const loadFailed = !isAuthChecking && isLoggedIn && !isLoading && !dto;
  /**
   * Why the page cannot show a profile yet: auth could not confirm who is signed
   * in, the backend answered for another account, or the profile request failed.
   */
  const blockedMessage = authError
    ? 'Could not confirm who is signed in.'
    : profileMismatch
      ? 'This profile belongs to a different account.'
      : loadFailed
        ? 'Could not load your profile.'
        : null;

  const retry = () => {
    if (authError || profileMismatch) void refreshAuth();
    else void refresh();
  };

  const stats = useMemo(
    () => ({
      total: tickets.length,
      open: tickets.filter((ticket) => ticket.status !== 'Resolved').length,
      resolved: tickets.filter((ticket) => ticket.status === 'Resolved').length,
    }),
    [tickets]
  );

  const cancelEditing = () => {
    setDraft(profile);
    setErrors({});
    setEditing(false);
  };

  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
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

    // Campus, department and role are set by an administrator, so they are not
    // sent (and the API rejects them for queue roles).
    void saveProfile(trimmed).then((ok) => {
      if (!ok) return;
      setEditing(false);
      setSaved(true);
    });
  };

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

  if (isBooting && !blockedMessage) {
    return (
      <div className="page-shell profile-page">
        <AppHeader title="My profile" subtitle="Your account details" />

        <p className="profile-status" role="status">
          Loading your profile…
        </p>

        <BottomNav />
      </div>
    );
  }

  if (blockedMessage) {
    return (
      <div className="page-shell profile-page">
        <AppHeader title="My profile" subtitle="Your account details" />

        <div className="profile-status profile-status--error" role="alert">
          <span>{blockedMessage}</span>
          <button type="button" className="btn btn-ghost" onClick={retry}>
            <RotateCcw size={14} aria-hidden="true" />
            Try again
          </button>
        </div>

        <BottomNav />
      </div>
    );
  }

  return (
    <div className="page-shell profile-page">
      <AppHeader title="My profile" subtitle="Your account details" />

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
            <h2 className="profile-name">{shownName}</h2>
            <p className="profile-handle">
              @{dto?.username ?? profile.username}
            </p>

            <p className="profile-email">
              <Mail size={14} aria-hidden="true" />
              <EmailText email={dto?.email ?? profile.email} />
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
            <h2 className="profile-name">Not signed in</h2>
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
              {editing && (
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
                {/* Set by an administrator, so it is shown read-only. */}
                <div className="profile-input profile-input--locked">
                  <input
                    id="campus"
                    name="campus"
                    value={draft.campus}
                    readOnly
                    aria-readonly="true"
                    placeholder="Not provided"
                  />
                </div>
              </div>

              <div className="profile-field">
                <label htmlFor="department">Department</label>
                <div className="profile-input profile-input--locked">
                  <input
                    id="department"
                    name="department"
                    value={draft.department}
                    readOnly
                    aria-readonly="true"
                    placeholder="Not provided"
                  />
                </div>
              </div>
            </div>

            <div className="profile-field">
              <label htmlFor="role">Role</label>
              <div className="profile-input profile-input--locked">
                <input
                  id="role"
                  name="role"
                  value={draft.role}
                  readOnly
                  aria-readonly="true"
                  placeholder="Not provided"
                />
              </div>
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
        </>
      )}

      {!isLoggedIn && (
        <div className="profile-footer">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSignIn}
          >
            <LogIn size={15} aria-hidden="true" />
            Sign in
          </button>
        </div>
      )}

      <BottomNav />
    </div>
  );
};

export default Profile;
