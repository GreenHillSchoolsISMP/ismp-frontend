import { useCallback, useEffect, useRef, useState } from 'react';
import { Menu } from 'lucide-react';
import type { Department } from '../../data/departments';
import { CREST_IMAGE } from './publicAssets';
import { navKeyForScreen, type InfoSheet, type PublicNavKey, type PublicScreen } from './constants';
import { usePublicIdentityCheck } from './hooks/usePublicIdentityCheck';
import { useTrackSession } from './hooks/useTrackSession';
import { usePublicSettings } from './settings';
import type { TrackIdentity } from './tracking';
import { DecorativeCurves } from './components/DecorativeCurves';
import { CornerPhoto, StartScreen } from './components/StartScreen';
import { CategoriesScreen } from './components/CategoriesScreen';
import { ReportForm } from '../../components/ReportForm/ReportForm';
import { TrackScreen } from './components/TrackScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { ConfirmIdentityModal } from './components/modals/ConfirmIdentityModal';
import { RightSidebar, SIDEBAR_ID } from './components/RightSidebar';
import '../../styles/brand.css';
import './PublicReport.css';

/**
 * Public incident reporting entry point. It owns its own full-screen shell so
 * it can render outside the staff layout and never scrolls the document.
 */
export default function PublicReport() {
  const [screen, setScreen] = useState<PublicScreen>('start');
  const [department, setDepartment] = useState<Department | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  /** True while "Confirm it's you" is asking who is looking. */
  const [identityOpen, setIdentityOpen] = useState(false);
  /** The ticket a sent report leaves behind, searched as soon as the panel opens. */
  const [ticketToTrack, setTicketToTrack] = useState<string | null>(null);
  /** The menu section the About links in Settings asked for. */
  const [infoRequest, setInfoRequest] = useState<{
    sheet: InfoSheet;
    nonce: number;
  } | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  /** Whether the backend can check the answers from "Confirm it's you". */
  const identityCheck = usePublicIdentityCheck();
  const track = useTrackSession();
  const { settings, change: changeSettings } = usePublicSettings();

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    menuButtonRef.current?.focus();
  }, []);

  /**
   * Opens the tracker. The "Confirm it's you" pop-up comes with it: once per
   * visit while the check is not connected, and until the details are known
   * once it is. Answering or skipping it leaves the ticket search on screen.
   */
  const goToTrack = useCallback(
    (identity: TrackIdentity | null, ticketNumber: string | null) => {
      if (identity) track.confirm(identity);
      setTicketToTrack(ticketNumber);
      setScreen('track');

      const known = identity ?? track.identity;
      // A confirmed identity needs no pop-up; otherwise it is asked once a
      // visit while the details cannot be checked, and until they are given
      // when they can.
      if (identityCheck ? !known : !track.promptSeen) setIdentityOpen(true);
    },
    [identityCheck, track]
  );

  const openTrack = useCallback(
    (ticketNumber?: string) => goToTrack(null, ticketNumber ?? null),
    [goToTrack]
  );

  /** Opens the settings; nothing there needs to know who is looking. */
  const openSettings = useCallback(() => {
    setScreen('settings');
  }, []);

  /** The About links: show that section of the menu, in the drawer on phones. */
  const openInfo = useCallback((sheet: InfoSheet) => {
    setInfoRequest((current) => ({ sheet, nonce: (current?.nonce ?? 0) + 1 }));
    if (window.matchMedia('(max-width: 900px)').matches) setDrawerOpen(true);
  }, []);

  const handleNavigate = useCallback(
    (key: PublicNavKey) => {
      setDrawerOpen(false);
      if (key === 'track') {
        openTrack();
        return;
      }
      if (key === 'settings') {
        openSettings();
        return;
      }
      setScreen('categories');
    },
    [openSettings, openTrack]
  );

  const confirmIdentity = (identity: TrackIdentity) => {
    track.confirm(identity);
    setIdentityOpen(false);
  };

  /**
   * "Skip and use my ticket number", and the same for "Continue" while the
   * backend cannot check details yet: remember the pop-up was answered, so the
   * search is shown straight away for the rest of the visit.
   */
  const skipIdentity = () => {
    track.markPromptSeen();
    setIdentityOpen(false);
  };

  useEffect(() => {
    if (!drawerOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDrawer();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, closeDrawer]);

  return (
    <div className="gh-brand pr-app">
      <main className="pr-main">
        {screen === 'start' ? <CornerPhoto /> : null}
        <DecorativeCurves />

        <div className="pr-topbar">
          <img src={CREST_IMAGE} alt="" />
          <b>
            GREENHILL
            <br />
            SCHOOLS
          </b>
          <button
            type="button"
            ref={menuButtonRef}
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            aria-expanded={drawerOpen}
            aria-controls={SIDEBAR_ID}
          >
            <Menu className="pr-ico" aria-hidden="true" />
          </button>
        </div>

        <div className="pr-stage">
          {screen === 'start' ? (
            <StartScreen
              onReport={() => setScreen('categories')}
              onTrack={() => openTrack()}
            />
          ) : null}

          {screen === 'categories' ? (
            <CategoriesScreen
              onBack={() => setScreen('start')}
              onPick={(picked) => {
                setDepartment(picked);
                setScreen('form');
              }}
            />
          ) : null}

          {screen === 'form' && department ? (
            <ReportForm
              variant="public"
              department={department}
              onBack={() => setScreen('categories')}
              onDone={() => {
                setDepartment(null);
                setScreen('start');
              }}
              onTrack={(identity, ticketNumber) => {
                setDepartment(null);
                goToTrack(identity, ticketNumber);
              }}
            />
          ) : null}

          {screen === 'track' ? (
            <TrackScreen
              identity={track.identity}
              connected={identityCheck}
              lockedUntil={track.lockedUntil}
              initialTicket={ticketToTrack ?? undefined}
              onConfirmIdentity={() => setIdentityOpen(true)}
              onHome={() => setScreen('start')}
              onStartAgain={() => {
                track.clear();
                setTicketToTrack(null);
              }}
              onAttemptFailed={track.recordFailure}
              onAttemptMatched={track.recordSuccess}
              onUnlock={track.unlock}
            />
          ) : null}

          {screen === 'settings' ? (
            <SettingsScreen
              settings={settings}
              onChange={changeSettings}
              onOpenInfo={openInfo}
              onHome={() => setScreen('start')}
            />
          ) : null}
        </div>
      </main>

      <RightSidebar
        active={navKeyForScreen(screen)}
        onNavigate={handleNavigate}
        open={drawerOpen}
        onClose={closeDrawer}
        reveal={infoRequest}
      />

      {drawerOpen ? (
        <div className="pr-scrim" onClick={closeDrawer} aria-hidden="true" />
      ) : null}

      {identityOpen ? (
        <ConfirmIdentityModal
          connected={identityCheck}
          initialMode={track.identity?.mode ?? 'named'}
          onConfirm={confirmIdentity}
          onSkip={skipIdentity}
          onCancel={() => setIdentityOpen(false)}
        />
      ) : null}
    </div>
  );
}
