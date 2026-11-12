import { useRef, useState, type KeyboardEvent } from 'react';
import { HelpCircle, List, Shield, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Modal } from './Modal';

type TabKey = 'how' | 'faq' | 'privacy';

const TABS: { key: TabKey; label: string; icon: LucideIcon }[] = [
  { key: 'how', label: 'How it works', icon: List },
  { key: 'faq', label: 'Questions', icon: HelpCircle },
  { key: 'privacy', label: 'Your privacy', icon: Shield },
];

interface AboutSystemModalProps {
  onClose: () => void;
}

/**
 * "About the system" as a pop-up: one short topic at a time behind a row of
 * tabs, so nothing needs scrolling past.
 */
export function AboutSystemModal({ onClose }: AboutSystemModalProps) {
  const [active, setActive] = useState<TabKey>('how');
  const tabRefs = useRef<Record<TabKey, HTMLButtonElement | null>>({
    how: null,
    faq: null,
    privacy: null,
  });

  const select = (key: TabKey) => {
    setActive(key);
    tabRefs.current[key]?.focus();
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next: number | null = null;
    if (event.key === 'ArrowRight') next = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = TABS.length - 1;
    if (next === null) return;
    event.preventDefault();
    select(TABS[next].key);
  };

  return (
    <Modal
      labelledBy="pr-about-title"
      dismissible
      className="pr-modal-about"
      onClose={onClose}
      autoFocusSelector='[role="tab"][aria-selected="true"]'
    >
      <div className="pr-about-head">
        <div>
          <h2 id="pr-about-title">About the system</h2>
          <p className="pr-sub">Report an incident at any GreenHill campus.</p>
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

      <div className="pr-tabs" role="tablist" aria-label="About the system">
        {TABS.map(({ key, label, icon: Icon }, index) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`pr-tab-${key}`}
            aria-selected={active === key}
            aria-controls={`pr-tabpanel-${key}`}
            tabIndex={active === key ? 0 : -1}
            ref={(el) => {
              tabRefs.current[key] = el;
            }}
            onClick={() => setActive(key)}
            onKeyDown={(event) => onTabKeyDown(event, index)}
          >
            <Icon className="pr-ico" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      <div
        className="pr-tabpanel"
        role="tabpanel"
        id={`pr-tabpanel-${active}`}
        aria-labelledby={`pr-tab-${active}`}
        tabIndex={0}
      >
        {active === 'how' ? (
          <ol className="pr-how">
            <li>Choose what the incident is about.</li>
            <li>Tell us what happened, then add your contact details.</li>
            <li>Keep your ticket number and track progress here any time.</li>
          </ol>
        ) : null}

        {active === 'faq' ? (
          <dl className="pr-faq">
            <dt>Who can see my report?</dt>
            <dd>
              Only the team handling it. Your contact details are never shown on the
              tracker.
            </dd>
            <dt>How long will it take?</dt>
            <dd>Urgent reports are looked at first. You’ll see each step as it happens.</dd>
            <dt>Can I stay anonymous?</dt>
            <dd>
              Yes, for sensitive topics like safety, bullying, wellbeing and staff
              matters.
            </dd>
            <dt>How do I track my report?</dt>
            <dd>
              Use “Track your report” with your ticket number and the details you gave.
            </dd>
          </dl>
        ) : null}

        {active === 'privacy' ? (
          <p>
            We use your details only to follow up on your report, in line with the Data
            Protection and Privacy Act, 2019.
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
