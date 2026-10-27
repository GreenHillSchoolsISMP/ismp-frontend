import { useCallback, useEffect, useRef, useState } from 'react';
import { Menu } from 'lucide-react';
import type { Department } from '../../data/departments';
import { CREST_IMAGE } from './publicAssets';
import { navKeyForScreen, PUBLIC_IDENTITY_CHECK_ENABLED, type PublicNavKey, type PublicScreen } from './constants';
import { useTrackSession } from './hooks/useTrackSession';
import type { TrackIdentity } from './tracking';
import { DecorativeCurves } from './components/DecorativeCurves';
import { CornerPhoto, StartScreen } from './components/StartScreen';
import { CategoriesScreen } from './components/CategoriesScreen';
import { ReportForm } from '../../components/ReportForm/ReportForm';
import { TrackScreen } from './components/TrackScreen';
import { NotifyScreen } from './components/NotifyScreen';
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
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const track = useTrackSession();

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    menuButtonRef.current?.focus();
  }, []);

  /** Opens the tracker, asking who is looking unless that is already settled. */
  const openTrack = useCallback(
    (ticketNumber?: string) => {
      setTicketToTrack(ticketNumber ?? null);
      if (PUBLIC_IDENTITY_CHECK_ENABLED && !track.identity) setIdentityOpen(true);
      setScreen('track');
    },
    [track.identity]
  );

  /** Opens the notification settings, asking who is looking unless that is settled. */
  const openNotify = useCallback(() => {
    if (PUBLIC_IDENTITY_CHECK_ENABLED && !track.identity) setIdentityOpen(true);
    setScreen('notify');
  }, [track.identity]);

  const handleNavigate = useCallback(
    (key: PublicNavKey) => {
      setDrawerOpen(false);
      if (key === 'track') {
        openTrack();
        return;
      }
      if (key === 'notify') {
        openNotify();
        return;
      }
      setScreen('categories');
    },
    [openNotify, openTrack]
  );

  const confirmIdentity = (identity: TrackIdentity) => {
    track.confirm(identity);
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
                if (identity) track.confirm(identity);
                setTicketToTrack(ticketNumber);
                setScreen('track');
              }}
            />
          ) : null}

          {screen === 'track' ? (
            <TrackScreen
              identity={track.identity}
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

          {screen === 'notify' ? (
            <NotifyScreen
              identity={track.identity}
              lockedUntil={track.lockedUntil}
              onConfirmIdentity={() => setIdentityOpen(true)}
              onHome={() => setScreen('start')}
              onStartAgain={track.clear}
              onAttemptFailed={track.recordFailure}
              onAttemptMatched={track.recordSuccess}
              onUnlock={track.unlock}
            />
          ) : null}
        </div>
      </main>

      <RightSidebar
        active={navKeyForScreen(screen)}
        onNavigate={handleNavigate}
        open={drawerOpen}
        onClose={closeDrawer}
      />

      {drawerOpen ? (
        <div className="pr-scrim" onClick={closeDrawer} aria-hidden="true" />
      ) : null}

      {identityOpen ? (
        <ConfirmIdentityModal
          initialMode={track.identity?.mode ?? 'named'}
          onConfirm={confirmIdentity}
          onCancel={() => setIdentityOpen(false)}
        />
      ) : null}
    </div>
  );
}
