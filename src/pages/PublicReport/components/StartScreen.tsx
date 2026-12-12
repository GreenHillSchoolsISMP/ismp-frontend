import { useRef, useState } from 'react';
import { ArrowRight, Check, ChevronRight, Info, KeyRound, Search, Settings, ShieldCheck } from 'lucide-react';
import type { PublicSettings } from '../settings';
import { READING_IMAGE, WALKING_IMAGE } from '../publicAssets';
import { AboutSystemModal } from './modals/AboutSystemModal';
import { SettingsModal } from './modals/SettingsModal';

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
  /** The way in for staff, repeated beside the main actions. */
  onStaffSignIn: () => void;
  settings: PublicSettings;
  onChange: (patch: Partial<PublicSettings>) => void;
}

export function StartScreen({
  onReport,
  onTrack,
  onStaffSignIn,
  settings,
  onChange,
}: StartScreenProps) {
  const [aboutOpen, setAboutOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const aboutChipRef = useRef<HTMLButtonElement>(null);
  const settingsChipRef = useRef<HTMLButtonElement>(null);

  return (
    <section className="pr-screen on pr-start" aria-labelledby="pr-start-heading">
      <div className="pr-start-copy">
        <div className="pr-eyebrow">GreenHill Holdings · Public reporting</div>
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

        <button type="button" className="pr-staff-link" onClick={onStaffSignIn}>
          <KeyRound className="pr-ico" aria-hidden="true" />
          Are you staff? Sign in
          <ChevronRight className="pr-ico pr-chip-go" aria-hidden="true" />
        </button>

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
            aria-haspopup="dialog"
            onClick={() => setAboutOpen(true)}
          >
            <span className="pr-chip-dot">
              <Info className="pr-ico" aria-hidden="true" />
            </span>
            About the system
            <ChevronRight className="pr-ico pr-chip-go" aria-hidden="true" />
          </button>
          <button
            type="button"
            ref={settingsChipRef}
            className="pr-chip pr-chip-btn"
            aria-haspopup="dialog"
            onClick={() => setSettingsOpen(true)}
          >
            <span className="pr-chip-dot">
              <Settings className="pr-ico" aria-hidden="true" />
            </span>
            Settings
            <ChevronRight className="pr-ico pr-chip-go" aria-hidden="true" />
          </button>
        </div>
      </div>

      <PhotoCollage />

      {settingsOpen ? (
        <SettingsModal
          settings={settings}
          onChange={onChange}
          onClose={() => setSettingsOpen(false)}
        />
      ) : null}

      {aboutOpen ? (
        <AboutSystemModal onClose={() => setAboutOpen(false)} />
      ) : null}
    </section>
  );
}
