import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  Flag,
  HelpCircle,
  List,
  LogIn,
  Search,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { CREST_IMAGE } from '../publicAssets';
import {
  PUBLIC_NAV_ITEMS,
  STAFF_SIGN_IN_PATH,
  type InfoSheet,
  type PublicNavKey,
} from '../constants';

export const SIDEBAR_ID = 'public-report-sidebar';

const NAV_ICONS: Record<PublicNavKey, LucideIcon> = {
  report: Flag,
  track: Search,
  settings: Settings,
};

type AccordionKey = 'how' | InfoSheet;

interface AccordionProps {
  sheetId: string;
  heading: string;
  icon: LucideIcon;
  expanded: boolean;
  onToggle: () => void;
  /** Lets Settings put the caret on a section it just opened. */
  buttonRef?: Ref<HTMLButtonElement>;
  children: ReactNode;
}

function Accordion({
  sheetId,
  heading,
  icon: Icon,
  expanded,
  onToggle,
  buttonRef,
  children,
}: AccordionProps) {
  return (
    <div className="pr-acc">
      <button
        type="button"
        ref={buttonRef}
        aria-expanded={expanded}
        aria-controls={sheetId}
        onClick={onToggle}
      >
        <Icon className="pr-ico" aria-hidden="true" />
        {heading}
        <ChevronDown className="pr-ico pr-chevron" aria-hidden="true" />
      </button>
      <div className="pr-acc-body" id={sheetId} hidden={!expanded}>
        {children}
      </div>
    </div>
  );
}

interface RightSidebarProps {
  active: PublicNavKey;
  onNavigate: (key: PublicNavKey) => void;
  /** Drawer state; only meaningful below the 900px breakpoint. */
  open: boolean;
  onClose: () => void;
  /**
   * A section to open and put the caret on, asked for by the About links in
   * Settings. A fresh object each time, so asking twice asks again.
   */
  reveal?: { sheet: InfoSheet; nonce: number } | null;
}

export function RightSidebar({
  active,
  onNavigate,
  open,
  onClose,
  reveal = null,
}: RightSidebarProps) {
  const [expanded, setExpanded] = useState<AccordionKey | null>('how');
  const closeRef = useRef<HTMLButtonElement>(null);
  const faqRef = useRef<HTMLButtonElement>(null);
  const privacyRef = useRef<HTMLButtonElement>(null);
  /* Below 900px the menu is a drawer; closed, it must leave the tab order. */
  const isDrawer = useMediaQuery('(max-width: 900px)');
  const offscreen = isDrawer && !open;

  const toggle = (key: AccordionKey) =>
    setExpanded((current) => (current === key ? null : key));

  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  // Opened from Settings: show the section and move the caret onto it. Focus
  // also brings it into view inside the menu's own scroll area.
  useEffect(() => {
    if (!reveal) return;
    setExpanded(reveal.sheet);
    const button = reveal.sheet === 'faq' ? faqRef.current : privacyRef.current;
    button?.focus();
  }, [reveal]);

  return (
    <aside
      id={SIDEBAR_ID}
      className={`pr-side${open ? ' open' : ''}`}
      aria-label="Menu and information"
      aria-hidden={offscreen || undefined}
      inert={offscreen}
    >
      <div className="pr-brand">
        <img src={CREST_IMAGE} alt="GreenHill Schools crest" />
        <span>
          <b>
            GREENHILL
            <br />
            SCHOOLS
          </b>
          <small>Public reporting</small>
        </span>
        <button
          type="button"
          ref={closeRef}
          className="pr-close"
          onClick={onClose}
          aria-label="Close menu"
        >
          <X className="pr-ico" aria-hidden="true" />
        </button>
      </div>

      <nav className="pr-nav" aria-label="Main">
        {PUBLIC_NAV_ITEMS.map((item) => {
          const Icon = NAV_ICONS[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onNavigate(item.key)}
              aria-current={active === item.key ? 'page' : undefined}
            >
              <span className="pr-nav-ni">
                <Icon className="pr-ico" aria-hidden="true" />
              </span>
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="pr-info">
        <Accordion
          sheetId="pr-acc-how"
          heading="How it works"
          icon={List}
          expanded={expanded === 'how'}
          onToggle={() => toggle('how')}
        >
          <ol className="pr-how">
            <li>Choose what the incident is about.</li>
            <li>Tell us what happened, then add your contact details.</li>
            <li>Keep your ticket number and track progress here any time.</li>
          </ol>
        </Accordion>

        <Accordion
          sheetId="pr-acc-faq"
          heading="Questions"
          icon={HelpCircle}
          expanded={expanded === 'faq'}
          onToggle={() => toggle('faq')}
          buttonRef={faqRef}
        >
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
            <dd>Use “Track your report” with your ticket number and the details you gave.</dd>
          </dl>
        </Accordion>

        <Accordion
          sheetId="pr-acc-privacy"
          heading="Your privacy"
          icon={Shield}
          expanded={expanded === 'privacy'}
          onToggle={() => toggle('privacy')}
          buttonRef={privacyRef}
        >
          <p>
            We use your details only to follow up on your report, in line with the Data
            Protection and Privacy Act, 2019.
          </p>
        </Accordion>
      </div>

      <Link className="pr-staff" to={STAFF_SIGN_IN_PATH}>
        <span>School staff?</span>
        <b>
          Sign in <LogIn className="pr-ico" aria-hidden="true" />
        </b>
      </Link>
    </aside>
  );
}
