import { useRef, useState, type ReactNode } from 'react';
import { AccountMenu } from './AccountMenu';
import { AppSwitcher } from './AppSwitcher';
import { ContextNotice } from './ContextNotice';
import { HeaderMoreMenu } from './HeaderMoreMenu';
import { NavMenuButton } from './NavMenuButton';
import { RoleSwitcher } from './RoleSwitcher';
import { useMediaQuery } from '../hooks/useMediaQuery';
import './PageHeader.css';

/** Below this width the controls and the heading no longer fit on one line. */
const PHONE_QUERY = '(max-width: 767.98px)';

interface PageHeaderProps {
  /** Three words at most, so it stays on one line. */
  title: string;
  /** One short line under the title: what this page wants the reader to do. */
  hint?: string;
  /** Page buttons, shown in a row just below the header. */
  actions?: ReactNode;
}

/**
 * The one header every page wears.
 *
 * It is always one row. On a laptop and a desktop the row is the page heading on
 * the left and, on the right, the app grid, the account and the ⋮ menu last.
 * On a phone the drawer button takes the far left, the app grid's own button is
 * dropped, and the right end is the account and the ⋮ menu, still last. There
 * is no brand line and no second line of text: the heading is the only thing
 * the header says.
 *
 * Notifications are not repeated here: they have their own entry (with the
 * unread count) in the side rail, so a bell in the banner would be a second way
 * to the same place.
 *
 * The drawer button only exists on a phone: the rail is always on screen from
 * 768px up, so nothing there needs to open it.
 *
 * The controls live here and nowhere else, so they cannot drift apart from page
 * to page, and the header sticks to the top of the window, so scrolling a long
 * page never loses them. The ⋮ menu holds Settings at every size, the app grid
 * on a phone, where the row has no room for the grid's own button, and Change
 * roles for an account that works as more than one role or place.
 *
 * A change of role is confirmed by a line under the header, which every page
 * picks up because it is held above them rather than by the page that made the
 * change: the change itself moves the person to another page.
 */
export function PageHeader({ title, hint, actions }: PageHeaderProps) {
  const isPhone = useMediaQuery(PHONE_QUERY);
  // The app grid has no button of its own on a phone: the ⋮ menu opens it, and
  // its panel hangs from that button.
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const [appsOpen, setAppsOpen] = useState(false);
  // The role panel hangs from the same button, for the same reason.
  const [rolesOpen, setRolesOpen] = useState(false);

  return (
    <>
      <header className="page-header" data-testid="page-header">
        <div className="page-header__bar">
          {isPhone && <NavMenuButton />}

          <div className="page-header__heading">
            <h1 className="page-header__title">{title}</h1>
            {hint && <p className="page-header__hint">{hint}</p>}
          </div>

          <div
            className="page-header__controls"
            data-testid="page-header-controls"
            role="group"
            aria-label="Page controls"
          >
            {/* The app grid has no button of its own on a phone: the ⋮ menu
                opens it, and its panel hangs from that button. */}
            <AppSwitcher
              hideTrigger={isPhone}
              open={isPhone ? appsOpen : undefined}
              onOpenChange={isPhone ? setAppsOpen : undefined}
              anchorRef={isPhone ? moreButtonRef : undefined}
            />
            <AccountMenu />
            <HeaderMoreMenu
              buttonRef={moreButtonRef}
              onOpenApps={isPhone ? () => setAppsOpen(true) : undefined}
              onChangeRoles={() => setRolesOpen(true)}
            />
            {/* The role panel has no button of its own: the ⋮ menu opens it,
                and it hangs from that button. */}
            <RoleSwitcher
              open={rolesOpen}
              onOpenChange={setRolesOpen}
              anchorRef={moreButtonRef}
            />
          </div>
        </div>
      </header>

      <ContextNotice />

      {actions && <div className="page-header__actions">{actions}</div>}
    </>
  );
}
