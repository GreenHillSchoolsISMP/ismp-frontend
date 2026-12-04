import React from 'react';
import { ExternalLink } from 'lucide-react';
import {
  AccountAppIcon,
  AppsGridIcon,
  CalendarAppIcon,
  ClassroomAppIcon,
  DriveAppIcon,
  EmailAppIcon,
  MeetAppIcon,
  ReportIssueAppIcon,
} from '../assets/icons/apps';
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
import './AppSwitcher.css';

/** Width of the panel on a pointer-sized screen; phones get the full width. */
const PANEL_WIDTH = 340;

/** Multicolour, self-drawn icons. None is a Google mark. */
const GOOGLE_ICONS: Record<GoogleAppIcon, React.ComponentType<{ className?: string }>> = {
  mail: EmailAppIcon,
  calendar: CalendarAppIcon,
  folder: DriveAppIcon,
  video: MeetAppIcon,
  cap: ClassroomAppIcon,
};

/**
 * The app switcher: the GreenHill systems this account may open, the school
 * Google apps for staff, and the account tools.
 *
 * The Google apps open in a new tab with `?authuser=<address>` so the school
 * account is the one Google uses; the tools and the workspace stay in this
 * tab. The panel closes on Escape and on a click outside it, keeps Tab inside
 * while it is open, and turns into a full-width sheet on a phone.
 */
export const AppSwitcher: React.FC = () => {
  const user = useOptionalUser();
  const isLoggedIn = user?.isLoggedIn ?? false;
  const systems = user?.systems ?? [];
  const profile = user?.profile ?? null;
  const dto = user?.dto ?? null;
  const { open, toggle, placement, buttonRef, panelRef, panelId, buttonProps } =
    useHeaderPanel(PANEL_WIDTH);

  const tiles = availableSystems(systems);
  const email = (dto?.email || profile?.email || '').trim();
  // Without an address there is no `authuser` hint, and the tile would open
  // whichever Google account the browser used last, so none is offered.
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
      <button
        ref={buttonRef}
        type="button"
        className="app-header__icon-btn app-switcher__btn"
        aria-label={open ? 'Close app switcher' : 'Open app switcher'}
        {...buttonProps}
        onClick={toggle}
      >
        <AppsGridIcon className="app-switcher__dots" />
      </button>

      {open && (
        <div
          ref={panelRef}
          id={panelId}
          className="app-switcher__panel"
          role="dialog"
          aria-label="GreenHill apps"
          tabIndex={-1}
          style={
            placement
              ? {
                  top: placement.top,
                  left: placement.left,
                  width: placement.width,
                }
              : undefined
          }
        >
          {tiles.length > 0 && (
            <section className="app-switcher__section">
              <h2 className="app-switcher__heading" id={`${panelId}-systems`}>
                GreenHill systems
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
                School Google apps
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
                      >
                        <span className="app-switcher__glyph" aria-hidden="true">
                          <Icon />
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
                  <a className="app-switcher__tool" href={accountHref}>
                    <span className="app-switcher__glyph" aria-hidden="true">
                      <AccountAppIcon />
                    </span>
                    <span className="app-switcher__name">My Account</span>
                  </a>
                </li>
              )}
              <li>
                <a className="app-switcher__tool" href={REPORT_ISSUE_PATH}>
                  <span className="app-switcher__glyph" aria-hidden="true">
                    <ReportIssueAppIcon />
                  </span>
                  <span className="app-switcher__name">Report an issue</span>
                </a>
              </li>
            </ul>
          </section>

          {workspaceHref && (
            <a className="app-switcher__workspace" href={workspaceHref}>
              <ExternalLink size={15} aria-hidden="true" />
              GreenHill Workspace
            </a>
          )}
        </div>
      )}
    </div>
  );
};
