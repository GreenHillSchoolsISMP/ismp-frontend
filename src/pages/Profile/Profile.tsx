import React, { ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Building2,
  Camera,
  CheckCircle2,
  LogIn,
  LogOut,
  Mail,
  Pencil,
  Phone,
  RotateCcw,
  Save,
  UserRound,
  X,
} from 'lucide-react';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import { CAMPUS_OPTIONS, useUser } from '../../context/UserContext';
import type { UserProfile } from '../../context/UserContext';
import { DEPARTMENTS } from '../../data/departments';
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
    initials,
    isLoggedIn,
    updateProfile,
    replaceProfile,
    resetProfile,
    signIn,
    signOut,
  } = useUser();
  const { tickets } = useTickets();

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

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
    replaceProfile({ ...draft, fullName: draft.fullName.trim() });
    setEditing(false);
    setSaved(true);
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
            <p className="profile-handle">@{profile.username}</p>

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
              <button type="submit" className="btn btn-primary">
                <Save size={15} aria-hidden="true" />
                Save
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
                placeholder="+233 ..."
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
              {CAMPUS_OPTIONS.map((campus) => (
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
              {DEPARTMENTS.map((department) => (
                <option key={department.id} value={department.name}>
                  {department.name}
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
