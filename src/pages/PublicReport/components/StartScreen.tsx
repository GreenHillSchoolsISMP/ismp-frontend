import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Info, Search, Settings, ShieldCheck } from 'lucide-react';
import type { PublicSettings } from '../settings';
import { READING_IMAGE, WALKING_IMAGE } from '../publicAssets';
import { AboutSystemPanel } from './AboutSystemPanel';
import { ChipDropDown } from './ChipDropDown';
import { SettingsPanel } from './SettingsPanel';

/** Overlapping photographs shown beside the welcome copy on wide screens. */
export function PhotoCollage() {
  return (
    <div className="pr-collage" aria-hidden="true">
      <div className="pr-ph pr-ph-a">
        <img src={WALKING_IMAGE} alt="" />
      </div>
      <div className="pr-ph pr-ph-b">
        <img src={READING_IMAGE} alt="" />
      </div>
      <div className="pr-float">
        <span className="pr-float-badge">
          <ShieldCheck className="pr-ico" aria-hidden="true" />
        </span>
        <span>
          <b>Sent to the right team</b>
          Your report goes straight to the department that can act on it.
        </span>
      </div>
    </div>
  );
}

/**
 * Round photograph tucked into the top corner of the main column. It replaces
 * the collage once the sidebar starts competing for horizontal space.
 */
export function CornerPhoto() {
  return (
    <div className="pr-sidephoto" aria-hidden="true">
      <span className="pr-sp-ring2" />
      <span className="pr-sp-ring" />
      <span className="pr-sp-img">
        <img src={READING_IMAGE} alt="" />
      </span>
      <span className="pr-sp-dot" />
      <span className="pr-sp-dot pr-sp-dot-alt" />
    </div>
  );
}

interface StartScreenProps {
  onReport: () => void;
  onTrack: () => void;
  settings: PublicSettings;
  /** Applies the change straight away and remembers it on this device. */
  onChange: (patch: Partial<PublicSettings>) => void;
}

/** Ids the chips point at with aria-controls. */
const ABOUT_PANEL_ID = 'pr-about-system';
const SETTINGS_PANEL_ID = 'pr-settings';

type OpenPanel = 'about' | 'settings' | null;

export function StartScreen({ onReport, onTrack, settings, onChange }: StartScreenProps) {
  const [openPanel, setOpenPanel] = useState<OpenPanel>(null);
  const aboutChipRef = useRef<HTMLButtonElement>(null);
  const settingsChipRef = useRef<HTMLButtonElement>(null);

  const toggle = (panel: Exclude<OpenPanel, null>) =>
    setOpenPanel((current) => (current === panel ? null : panel));

  /** Closes the drop-down and puts the caret back on the chip that opened it. */
  const close = useCallback((panel: Exclude<OpenPanel, null>) => {
    setOpenPanel(null);
    const chip = panel === 'about' ? aboutChipRef : settingsChipRef;
    chip.current?.focus();
  }, []);

  useEffect(() => {
    if (!openPanel) return;

    const panel = openPanel;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(panel);
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [openPanel, close]);

  return (
    <section className="pr-screen on pr-start" aria-labelledby="pr-start-heading">
      <div className="pr-start-copy">
        <div className="pr-eyebrow">GreenHill Schools · Public reporting</div>
        <h1 id="pr-start-heading">
          Report an incident.
          <br />
          We’ll take it from <em>there</em>.
        </h1>
        <p className="pr-lead">
          For parents, guardians, visitors and our community. Tell us what happened at
          any GreenHill campus, no account needed.
        </p>

        <div className="pr-cta">
          <button type="button" className="pr-btn pr-btn-gold" onClick={onReport}>
            Report an incident
            <span className="pr-arrow">
              <ArrowRight className="pr-ico" aria-hidden="true" />
            </span>
          </button>
          <button type="button" className="pr-btn pr-btn-ghost" onClick={onTrack}>
            <Search className="pr-ico" aria-hidden="true" />
            Track your report
          </button>
        </div>

        <div className="pr-chips">
          <span className="pr-chip">
            <span className="pr-chip-dot">
              <Check className="pr-ico" aria-hidden="true" />
            </span>
            No account needed
          </span>
          <button
            type="button"
            ref={aboutChipRef}
            className="pr-chip pr-chip-btn"
            aria-expanded={openPanel === 'about'}
            aria-controls={ABOUT_PANEL_ID}
            onClick={() => toggle('about')}
          >
            <span className="pr-chip-dot">
              <Info className="pr-ico" aria-hidden="true" />
            </span>
            About the system
          </button>
          <button
            type="button"
            ref={settingsChipRef}
            className="pr-chip pr-chip-btn"
            aria-expanded={openPanel === 'settings'}
            aria-controls={SETTINGS_PANEL_ID}
            onClick={() => toggle('settings')}
          >
            <span className="pr-chip-dot">
              <Settings className="pr-ico" aria-hidden="true" />
            </span>
            Settings
          </button>
        </div>

        <AboutSystemPanel id={ABOUT_PANEL_ID} open={openPanel === 'about'} />

        <ChipDropDown
          id={SETTINGS_PANEL_ID}
          open={openPanel === 'settings'}
          className="pr-drop-card-set"
        >
          <SettingsPanel settings={settings} onChange={onChange} />
        </ChipDropDown>
      </div>

      <PhotoCollage />
    </section>
  );
}
