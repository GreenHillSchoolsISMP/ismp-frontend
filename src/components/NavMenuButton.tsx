import React from 'react';
import { Menu } from 'lucide-react';
import { useSideNav } from './SideNav';

/**
 * Opens the app's left navigation drawer. For pages that have no AppHeader,
 * so they would otherwise have no way to reach the navigation on phones and
 * tablets. Hidden once the rail is permanently visible (desktop).
 */
export const NavMenuButton: React.FC<{ testId?: string }> = ({
  testId = 'nav-menu-btn',
}) => {
  const { isOpen, toggle } = useSideNav();

  return (
    <button
      type="button"
      data-testid={testId}
      className="nav-menu-btn"
      aria-label={isOpen ? 'Close navigation' : 'Open navigation'}
      aria-expanded={isOpen}
      aria-controls="side-nav"
      onClick={toggle}
    >
      <Menu size={20} aria-hidden="true" />
    </button>
  );
};
