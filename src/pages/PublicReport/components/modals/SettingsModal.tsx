import { X } from 'lucide-react';
import type { PublicSettings } from '../../settings';
import { SettingsPanel } from '../SettingsPanel';
import { Modal } from './Modal';

interface SettingsModalProps {
  settings: PublicSettings;
  onChange: (patch: Partial<PublicSettings>) => void;
  onClose: () => void;
}

/** Appearance, text size and the saved ticket number, as a pop-up. */
export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  return (
    <Modal
      labelledBy="pr-settings-title"
      dismissible
      className="pr-modal-about pr-modal-settings"
      autoFocusSelector='input[type="radio"]:checked'
      onClose={onClose}
    >
      <div className="pr-about-head">
        <div>
          <h2 id="pr-settings-title">Settings</h2>
          <p className="pr-sub">Choose how this page looks for you.</p>
        </div>
        <button
          type="button"
          className="pr-about-close"
          onClick={onClose}
          aria-label="Close"
        >
          <X className="pr-ico" aria-hidden="true" />
        </button>
      </div>

      <div className="pr-settings-body">
        <SettingsPanel settings={settings} onChange={onChange} />
      </div>
    </Modal>
  );
}
