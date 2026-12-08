import React from 'react';
import {
  Calendar,
  ExternalLink,
  Flag,
  Grip,
  Mail,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useOptionalUser } from '../context/UserContext';
import { authWorkspaceUrl } from '../api/workspace';
import {
  GOOGLE_APPS,
  REPORT_ISSUE_PATH,
  authAccountUrl,
  availableSystems,
  googleAppUrl,
  googleAppsEnabled,
  type GoogleAppIcon,
} from '../data/systems';
import { useHeaderPanel } from '../hooks/useHeaderPanel';
import { HeaderPanel } from './HeaderPanel';
import './AppSwitcher.css';

/** The panel's own width; the shared cap and the screen still apply. */
const PANEL_WIDTH = 340;

/**
 * Generic line icons, one per Google app. They are drawn in the colour Google
 * uses for that app so the tiles read at a glance, but they are our own marks
 * and never Google's own.
 */
const GOOGLE_ICONS: Record<GoogleAppIcon, LucideIcon> = {
  mail: Mail,
  calendar: Calendar,
};

interface AppSwitcherProps {
  /**
   * Draws only the panel, for a header that opens it from another control
   * (the ⋮ menu on a phone, where the row has no room for a fifth button).
   */
  hideTrigger?: boolean;
  /** Controlled open state, used with `hideTrigger`. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The control the panel hangs from, when it is not this component's own. */
  anchorRef?: React.RefObject<HTMLButtonElement | null>;
}

/**
 * The app switcher: the GreenHill systems this account may open, the Google
 * apps, and the account tools.
 *
 * The Google apps open in a new tab through Google's account chooser, so the
 * account the person signed in with is the one Google uses; the tools and the
 * workspace stay in this tab. They are offered to any signed-in account with
 * an address, whatever its domain. The panel closes on Escape and on a click
 * outside it, keeps Tab inside while it is open, and opens as a card under its
 * button on every screen size, phones included.
 */
export const AppSwitcher: React.FC<AppSwitcherProps> = ({
  hideTrigger = false,
  open: controlledOpen,
  onOpenChange,
  anchorRef,
}) => {
  // The banner is shared chrome: outside a session provider it simply offers nothing.
  const user = useOptionalUser();
  const { isLoggedIn, systems, profile, dto } = user ?? {
    isLoggedIn: false,
    systems: [],
    profile: undefined,
    dto: undefined,
  };
  const { open, toggle, close, placement, buttonRef, panelRef, panelId, buttonProps } =
    useHeaderPanel(PANEL_WIDTH, {
      open: controlledOpen,
      onOpenChange,
      anchorRef,
    });

  const tiles = availableSystems(systems);
  const email = (dto?.email || profile?.email || '').trim();
  // Without an address the chooser cannot be aimed at this account, and the
  // tile would open whichever Google account the browser used last, so none is
  // offered. Any address will do: there is no domain test.
  const googleApps = googleAppsEnabled() && email !== '' ? GOOGLE_APPS : [];
  const accountHref = authAccountUrl();

  const workspace = authWorkspaceUrl();
  // `pick=1` says the workspace was opened on purpose: it must not jump on to
  // the system this account used last.
  const workspaceHref = workspace
    ? `${workspace}${workspace.includes('?') ? '&' : '?'}pick=1`
    : '';

  // Nothing to offer without a session.
  if (!isLoggedIn) return null;

  return (
    <div className="app-switcher">
      {!hideTrigger && (
        <button
          ref={buttonRef}
          type="button"
          className="app-header__icon-btn app-switcher__btn"
          aria-label={open ? 'Close app switcher' : 'Open app switcher'}
          {...buttonProps}
          onClick={toggle}
        >
          <Grip size={20} aria-hidden="true" />
        </button>
      )}

      <HeaderPanel
        open={open}
        onClose={close}
        panelRef={panelRef}
        panelId={panelId}
        label="GreenHill apps"
        placement={placement}
        className="app-switcher__panel"
      >
        {tiles.length > 0 && (
          <section className="app-switcher__section">
            <h2 className="app-switcher__heading" id={`${panelId}-systems`}>
              GreenHill Systems
            </h2>
            <ul
              className="app-switcher__grid"
              aria-labelledby={`${panelId}-systems`}
            >
              {tiles.map((tile) =>
                tile.current ? (
                  <li key={tile.id}>
                    <div
                      className="app-switcher__tile app-switcher__tile--current"
                      aria-current="page"
                      title={tile.name}
                    >
                      <img className="app-switcher__logo" src={tile.logo} alt="" />
                      <span className="app-switcher__name">{tile.id}</span>
                      <span className="app-switcher__here">You&rsquo;re here</span>
                    </div>
                  </li>
                ) : (
                  <li key={tile.id}>
                    <a
                      className="app-switcher__tile"
                      href={tile.url}
                      title={tile.name}
                      aria-label={`${tile.name} (${tile.id})`}
                      onClick={close}
                    >
                      <img className="app-switcher__logo" src={tile.logo} alt="" />
                      <span className="app-switcher__name">{tile.id}</span>
                    </a>
                  </li>
                )
              )}
            </ul>
          </section>
        )}

        {googleApps.length > 0 && (
          <section className="app-switcher__section app-switcher__section--divided">
            <h2 className="app-switcher__heading" id={`${panelId}-google`}>
              School Google Apps
            </h2>
            <ul
              className="app-switcher__grid"
              aria-labelledby={`${panelId}-google`}
            >
              {googleApps.map((app) => {
                const Icon = GOOGLE_ICONS[app.icon];
                return (
                  <li key={app.id}>
                    <a
                      className="app-switcher__tile"
                      href={googleAppUrl(app, email)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={app.name}
                      onClick={close}
                    >
                      <span
                        className={`app-switcher__glyph app-switcher__glyph--${app.icon}`}
                        aria-hidden="true"
                      >
                        <Icon size={22} />
                      </span>
                      <span className="app-switcher__name">{app.name}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section className="app-switcher__section app-switcher__section--divided">
          <h2 className="app-switcher__heading" id={`${panelId}-tools`}>
            Tools
          </h2>
          <ul className="app-switcher__tools" aria-labelledby={`${panelId}-tools`}>
            {accountHref && (
              <li>
                <a className="app-switcher__tool" href={accountHref} onClick={close}>
                  <span
                    className="app-switcher__glyph app-switcher__glyph--tool"
                    aria-hidden="true"
                  >
                    <UserRound size={18} />
                  </span>
                  <span className="app-switcher__name">My Account</span>
                </a>
              </li>
            )}
            <li>
              <a className="app-switcher__tool" href={REPORT_ISSUE_PATH} onClick={close}>
                <span
                  className="app-switcher__glyph app-switcher__glyph--tool"
                  aria-hidden="true"
                >
                  <Flag size={18} />
                </span>
                <span className="app-switcher__name">Report an issue</span>
              </a>
            </li>
          </ul>
        </section>

        {workspaceHref && (
          <a className="app-switcher__workspace" href={workspaceHref} onClick={close}>
            <ExternalLink size={15} aria-hidden="true" />
            GreenHill Workspace
          </a>
        )}
      </HeaderPanel>
    </div>
  );
};
