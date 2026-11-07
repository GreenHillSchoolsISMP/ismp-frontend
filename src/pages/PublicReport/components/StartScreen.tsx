import {
  ArrowRight,
  Check,
  Clock,
  EyeOff,
  Search,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { READING_IMAGE, WALKING_IMAGE } from '../publicAssets';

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
  onSettings: () => void;
}

export function StartScreen({
  onReport,
  onTrack,
  onSettings,
}: StartScreenProps) {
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
          {/* Below the two main actions, spanning the same width. */}
          <button
            type="button"
            className="pr-btn pr-btn-quiet pr-cta-settings"
            onClick={onSettings}
          >
            <Settings className="pr-ico" aria-hidden="true" />
            Settings
          </button>
        </div>

        <div className="pr-chips">
          <span className="pr-chip">
            <span className="pr-chip-dot">
              <Check className="pr-ico" aria-hidden="true" />
            </span>
            No account needed
          </span>
          <span className="pr-chip">
            <span className="pr-chip-dot">
              <EyeOff className="pr-ico" aria-hidden="true" />
            </span>
            Anonymous option for sensitive reports
          </span>
          <span className="pr-chip">
            <span className="pr-chip-dot">
              <Clock className="pr-ico" aria-hidden="true" />
            </span>
            Takes a few minutes
          </span>
        </div>
      </div>

      <PhotoCollage />
    </section>
  );
}
