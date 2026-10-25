import { useCallback, useEffect, useRef, useState } from 'react';
import { Menu } from 'lucide-react';
import type { Department } from '../../data/departments';
import { CREST_IMAGE } from './publicAssets';
import { navKeyForScreen, type PublicNavKey, type PublicScreen } from './constants';
import { DecorativeCurves } from './components/DecorativeCurves';
import { CornerPhoto, StartScreen } from './components/StartScreen';
import { CategoriesScreen } from './components/CategoriesScreen';
import { ReportForm } from './components/ReportForm/ReportForm';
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
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    menuButtonRef.current?.focus();
  }, []);

  const handleNavigate = useCallback((key: PublicNavKey) => {
    setDrawerOpen(false);
    setScreen(key === 'report' ? 'categories' : key);
  }, []);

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
              onTrack={() => setScreen('track')}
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
              department={department}
              onBack={() => setScreen('categories')}
              onDone={() => {
                setDepartment(null);
                setScreen('start');
              }}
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
    </div>
  );
}
