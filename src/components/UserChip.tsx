import React from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { UserRound } from 'lucide-react';
import { useOptionalUser } from '../context/UserContext';
import { useIdentity } from '../hooks/useIdentity';
import './AppHeader.css';
import './UserChip.css';

interface UserChipProps {
  /** True on the navy bands (dashboards and admin pages). */
  onNavy?: boolean;
}

export const UserChip: React.FC<UserChipProps> = ({ onNavy = false }) => {
  const user = useOptionalUser();
  const identity = useIdentity();
  const inRouter = useInRouterContext();

  const name = user?.dto?.full_name || identity.name;
  const role = user?.dto?.role || identity.role;
  const email = user?.dto?.email || user?.profile.email || '';
  const known = Boolean(name) && name !== '—';
  const avatar = user?.profile.avatar;

  const className = `app-header__account${onNavy ? ' user-chip--on-navy' : ''}`;
  const label = known ? 'Open profile' : 'Not signed in';
  const title = known ? `${name}${email ? ` · ${email}` : ''}` : 'Not signed in';

  const content = (
    <>
      <span className="app-header__avatar" aria-hidden="true">
        {!known ? (
          <UserRound size={18} />
        ) : avatar ? (
          <img src={avatar} alt="" />
        ) : (
          <span className="app-header__initials">{identity.initials}</span>
        )}
      </span>
      {known && (
        <span className="app-header__account-meta">
          <span className="app-header__account-name">{name}</span>
          <span className="app-header__account-role" title={role}>
            {role}
          </span>
        </span>
      )}
    </>
  );

  return inRouter ? (
    <Link to="/profile" className={className} aria-label={label} title={title}>
      {content}
    </Link>
  ) : (
    <span className={className} aria-label={label} title={title}>
      {content}
    </span>
  );
};