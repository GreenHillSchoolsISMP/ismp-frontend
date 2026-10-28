import React from 'react';
import logo from '../assets/ISMPlog.jpeg';
import './StaffLogo.css';

interface StaffLogoProps {
  alt: string;
  
  className?: string;
}


export const StaffLogo: React.FC<StaffLogoProps> = ({ alt, className }) => (
  <span className={`staff-logo${className ? ` ${className}` : ''}`}>
    <img src={logo} alt={alt} className="staff-logo__image" />
  </span>
);
