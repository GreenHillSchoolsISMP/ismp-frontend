import { useRef, useState, type ReactNode } from 'react';
import { AccountMenu } from './AccountMenu';
import { AppSwitcher } from './AppSwitcher';
import { HeaderMoreMenu } from './HeaderMoreMenu';
import { NavMenuButton } from './NavMenuButton';
import { NotificationsBell } from './NotificationsBell';
import { useMediaQuery } from '../hooks/useMediaQuery';
import './PageHeader.css';

/** Below this width the controls and the heading no longer fit on one line. */
const PHONE_QUERY = '(max-width: 767.98px)';

interface PageHeaderProps {
  /** Three words at most, so it stays on one line. */
  title: string;
  /** Page buttons, shown in a row just below the header. */
  actions?: ReactNode;
}

/**
 * The one header every page wears.
 *
 * On a laptop it is one row: the page heading on the left, and the controls on
 * the right — notifications, the app grid, the ⋮ menu and the account. On a
 * phone it is two rows: the drawer button far left with notifications, ⋮ and
 * the account on the right, then the heading, lined up with the drawer button.
 * There is no brand line and no second line of text: the heading is the only
 * thing the header says.
 *
 * The controls live here and nowhere else, so they cannot drift apart from page
 * to page, and the header sticks to the top of the window, so scrolling a long
 * page never loses them. The ⋮ menu holds Settings at every size, and the app
 * grid on a phone, where the row has no room for the grid's own button.
 */
export function PageHeader({ title, actions }: PageHeaderProps) {
  const isPhone = useMediaQuery(PHONE_QUERY);
  // The app grid has no button of its own on a phone: the ⋮ menu opens it, and
  // its panel hangs from that button.
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const [appsOpen, setAppsOpen] = useState(false);

  return (
    <>
      <header className="page-header" data-testid="page-header">
        <div className="page-header__bar">
          <NavMenuButton />

          <h1 className="page-header__title">{title}</h1>

          <div
            className="page-header__controls"
            data-testid="page-header-controls"
            role="group"
            aria-label="Page controls"
          >
            <NotificationsBell />
            {isPhone ? (
              <AppSwitcher
                hideTrigger
                open={appsOpen}
                onOpenChange={setAppsOpen}
                anchorRef={moreButtonRef}
              />
            ) : (
              <AppSwitcher />
            )}
            <HeaderMoreMenu
              buttonRef={moreButtonRef}
              onOpenApps={isPhone ? () => setAppsOpen(true) : undefined}
            />
            <AccountMenu />
          </div>
        </div>
      </header>

      {actions && <div className="page-header__actions">{actions}</div>}
    </>
  );
}
