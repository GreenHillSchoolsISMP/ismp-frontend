import { useCallback, useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import type { Department } from '../../data/departments';
import { queryClient } from '../../api/queryClient';
import { persistCatalogue } from '../../api/catalogueCache';
import { DEPARTMENTS_SNAPSHOT } from '../../data/departmentsSnapshot';
import { prefetchPublicCatalogue, queryKeys } from '../../hooks/useCatalogue';
import { startStaffSignIn } from '../../utils/staffEntry';
import { CREST_IMAGE } from './publicAssets';
import type { PublicScreen } from './constants';
import { useTrackSession } from './hooks/useTrackSession';
import { usePublicSettings } from './settings';
import { looksLikeTicket, normaliseTicket } from './tracking';
import { DecorativeCurves } from './components/DecorativeCurves';
import { CornerPhoto, StartScreen } from './components/StartScreen';
import { CategoriesScreen } from './components/CategoriesScreen';
import { ReportForm } from '../../components/ReportForm/ReportForm';
import { TrackScreen } from './components/TrackScreen';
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
  const track = useTrackSession();
  const { settings, change: changeSettings } = usePublicSettings();
  /** Only a deployment with no sign-in address at all can fail to start. */
  const [staffError, setStaffError] = useState('');

  /**
   * The way in for staff. It starts the normal, visible sign-in at auth, which
   * returns to /callback and from there to the home for their role.
   */
  const beginStaffSignIn = useCallback(() => {
    setStaffError('');
    void startStaffSignIn().catch((cause: Error) => setStaffError(cause.message));
  }, []);

  /**
   * Opens the tracker on its single search form. A ticket that comes with it
   * (from the report just sent, the start screen or a link) is already in the
   * form and is searched at once.
   */
  const openTrack = useCallback((ticketNumber?: string) => {
    setTicketToTrack(ticketNumber ?? null);
    setScreen('track');
  }, []);

  // Warm the team list while the start screen is showing, so the next screen
  // does not make the visitor wait for it.
  useEffect(() => {
    prefetchPublicCatalogue(queryClient);
  }, []);

  // A tracking link (`/report?ticket=INC-…`) opens the tracker with that ticket
  // already in the form and searched.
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
          <button
            type="button"
            className="pr-btn pr-btn-staff pr-topbar-staff"
            onClick={beginStaffSignIn}
          >
            <KeyRound className="pr-ico" aria-hidden="true" />
            Are you staff? Sign in
          </button>
        </div>

        {staffError ? (
          <p className="pr-staff-error" role="alert">
            {staffError}
          </p>
        ) : null}

        <div className="pr-stage">
          {screen === 'start' ? (
            <StartScreen
              onReport={() => setScreen('categories')}
              onTrack={() => openTrack()}
              onStaffSignIn={beginStaffSignIn}
              settings={settings}
              onChange={changeSettings}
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
              onTrack={(ticketNumber) => {
                setDepartment(null);
                openTrack(ticketNumber);
              }}
            />
          ) : null}

          {screen === 'track' ? (
            <TrackScreen
              lockedUntil={track.lockedUntil}
              initialTicket={ticketToTrack ?? undefined}
              attemptsLeft={track.attemptsLeft}
              onHome={() => setScreen('start')}
              onAttemptFailed={track.recordFailure}
              onAttemptLocked={track.lock}
              onAttemptMatched={track.recordSuccess}
              onUnlock={track.unlock}
            />
          ) : null}

        </div>
      </main>

    </div>
  );
}
