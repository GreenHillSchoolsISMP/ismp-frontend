import { useCallback, useEffect, useState } from 'react';
import type { Department } from '../../data/departments';
import { queryClient } from '../../api/queryClient';
import { persistCatalogue } from '../../api/catalogueCache';
import { DEPARTMENTS_SNAPSHOT } from '../../data/departmentsSnapshot';
import { prefetchPublicCatalogue, queryKeys } from '../../hooks/useCatalogue';
import { CREST_IMAGE } from './publicAssets';
import type { PublicScreen } from './constants';
import { usePublicIdentityCheck } from './hooks/usePublicIdentityCheck';
import { useTrackSession } from './hooks/useTrackSession';
import { usePublicSettings } from './settings';
import { looksLikeTicket, normaliseTicket, type TrackIdentity } from './tracking';
import { DecorativeCurves } from './components/DecorativeCurves';
import { CornerPhoto, StartScreen } from './components/StartScreen';
import { CategoriesScreen } from './components/CategoriesScreen';
import { ReportForm } from '../../components/ReportForm/ReportForm';
import { TrackScreen } from './components/TrackScreen';
import { SettingsScreen } from './components/SettingsScreen';
import '../../styles/brand.css';
import './PublicReport.css';

// At import time, before the first render: last visit's lists are in the cache
// and the fresh copies start loading immediately.
persistCatalogue(
  queryClient,
  [queryKeys.departments, queryKeys.departmentFaqs, queryKeys.campuses],
  [[queryKeys.departments, DEPARTMENTS_SNAPSHOT]]
);
prefetchPublicCatalogue(queryClient);

/**
 * Public incident reporting entry point. It owns its own full-screen shell so
 * it can render outside the staff layout and never scrolls the document.
 */
export default function PublicReport() {
  const [screen, setScreen] = useState<PublicScreen>('start');
  const [department, setDepartment] = useState<Department | null>(null);
  /** The ticket a sent report leaves behind, searched as soon as the panel opens. */
  const [ticketToTrack, setTicketToTrack] = useState<string | null>(null);
  /** Whether the backend can check the answers from "Confirm it's you". */
  const identityCheck = usePublicIdentityCheck();
  const track = useTrackSession();
  const { settings, change: changeSettings } = usePublicSettings();

  /**
   * Opens the tracker on its single search form. A ticket that comes with it
   * (from the report just sent, the start screen or a link) is already in the
   * form, and is searched at once when nothing more is needed to look it up.
   */
  const goToTrack = useCallback(
    (identity: TrackIdentity | null, ticketNumber: string | null) => {
      if (identity) track.confirm(identity);
      setTicketToTrack(ticketNumber);
      setScreen('track');
    },
    [track]
  );

  const openTrack = useCallback(
    (ticketNumber?: string) => goToTrack(null, ticketNumber ?? null),
    [goToTrack]
  );

  /** Opens the settings; nothing there needs to know who is looking. */
  const openSettings = useCallback(() => {
    setScreen('settings');
  }, []);

  // Warm the team list while the start screen is showing, so the next screen
  // does not make the visitor wait for it.
  useEffect(() => {
    prefetchPublicCatalogue(queryClient);
  }, []);

  // A tracking link (`/report?ticket=INC-…`) opens the tracker with that ticket
  // already in the form, so the person only has to add what proves it is theirs.
  useEffect(() => {
    const linked = new URLSearchParams(window.location.search).get('ticket');
    if (linked && looksLikeTicket(linked)) openTrack(normaliseTicket(linked));
    // Only on arrival: the link is read once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        </div>

        <div className="pr-stage">
          {screen === 'start' ? (
            <StartScreen
              onReport={() => setScreen('categories')}
              onTrack={() => openTrack()}
              onSettings={openSettings}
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
              attemptsLeft={track.attemptsLeft}
              onVerified={track.confirm}
              onHome={() => setScreen('start')}
              onStartAgain={() => {
                track.clear();
                setTicketToTrack(null);
              }}
              onAttemptFailed={track.recordFailure}
              onAttemptLocked={track.lock}
              onAttemptMatched={track.recordSuccess}
              onUnlock={track.unlock}
            />
          ) : null}

          {screen === 'settings' ? (
            <SettingsScreen
              settings={settings}
              onChange={changeSettings}
              onHome={() => setScreen('start')}
            />
          ) : null}
        </div>
      </main>

    </div>
  );
}
