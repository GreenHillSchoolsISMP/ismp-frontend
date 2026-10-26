import React from 'react';
import logo from '../assets/ISMPlog.jpeg';
import './StaffLogo.css';

interface StaffLogoProps {
  alt: string;
  /** Extra class for the per-place size (e.g. `side-nav__logo`). */
  className?: string;
}

/**
 * The staff platform logo: the "G" mark inside a white circular badge.
 *
 * Every staff surface uses this so the circle looks the same everywhere and
 * only the size, which comes from the passed-in class, changes.
 */
export const StaffLogo: React.FC<StaffLogoProps> = ({ alt, className }) => (
  <span className={`staff-logo${className ? ` ${className}` : ''}`}>
    <img src={logo} alt={alt} className="staff-logo__image" />
  </span>
);
