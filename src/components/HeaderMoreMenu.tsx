import type { RefObject } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { ArrowLeftRight, Grip, MoreVertical, SlidersHorizontal } from 'lucide-react';
import { useOptionalUser } from '../context/UserContext';
import { useHeaderPanel } from '../hooks/useHeaderPanel';
import { HeaderPanel } from './HeaderPanel';
import './HeaderMoreMenu.css';

/** The panel's own width; the shared cap and the screen still apply. */
const PANEL_WIDTH = 240;

const SETTINGS_PATH = '/settings';

interface HeaderMoreMenuProps {
  /** The ⋮ button, which the app grid's panel hangs from on a phone. */
  buttonRef?: RefObject<HTMLButtonElement | null>;
  /** Opens the app grid; given only on a phone, where it has no button. */
  onOpenApps?: () => void;
  /** Opens the role panel; given by the header, which owns that panel. */
  onChangeRoles?: () => void;
}

/**
 * The header's ⋮ menu: the small set of things that belong to every page but do
 * not deserve a button of their own.
 *
 * Settings is here at every size. Change roles is here for an account that
 * works as more than one role or place — and only then, so nobody is offered a
 * choice that does not exist. The app grid is here on a phone only: the phone
 * row is the drawer button, notifications, this menu and the account, so the
 * grid is one tap further in rather than a fifth icon.
 */
export const HeaderMoreMenu: React.FC<HeaderMoreMenuProps> = ({
  buttonRef,
  onOpenApps,
  onChangeRoles,
}) => {
  const inRouter = useInRouterContext();
  // The banner is shared chrome: outside a session provider there is no scope.
  const user = useOptionalUser();
  const canChangeRoles = Boolean(onChangeRoles) && Boolean(user?.workContext?.switchable);
  const { open, toggle, close, placement, buttonRef: ownRef, panelRef, panelId, buttonProps } =
    useHeaderPanel(PANEL_WIDTH);

  const settingsIcon = <SlidersHorizontal size={18} aria-hidden="true" />;

  return (
    <>
      <button
        ref={(node) => {
          ownRef.current = node;
          if (buttonRef) buttonRef.current = node;
        }}
        type="button"
        className="page-header__icon-btn header-more__btn"
        aria-label={open ? 'Close menu' : 'Settings and more'}
        title="Settings and more"
        {...buttonProps}
        onClick={toggle}
      >
        <MoreVertical size={20} aria-hidden="true" />
      </button>

      <HeaderPanel
        open={open}
        onClose={close}
        panelRef={panelRef}
        panelId={panelId}
        label="Settings and more"
        placement={placement}
        className="header-more"
      >
        <ul className="header-more__list">
          <li>
            {inRouter ? (
              <Link className="header-more__item" to={SETTINGS_PATH} onClick={close}>
                {settingsIcon}
                Settings
              </Link>
            ) : (
              <a className="header-more__item" href={SETTINGS_PATH} onClick={close}>
                {settingsIcon}
                Settings
              </a>
            )}
          </li>
          {canChangeRoles && (
            <li>
              <button
                type="button"
                className="header-more__item"
                onClick={() => {
                  close();
                  onChangeRoles?.();
                }}
              >
                <ArrowLeftRight size={18} aria-hidden="true" />
                Change roles
              </button>
            </li>
          )}
          {onOpenApps && (
            <li>
              <button
                type="button"
                className="header-more__item"
                onClick={() => {
                  close();
                  onOpenApps();
                }}
              >
                <Grip size={18} aria-hidden="true" />
                Apps
              </button>
            </li>
          )}
        </ul>
      </HeaderPanel>
    </>
  );
};
