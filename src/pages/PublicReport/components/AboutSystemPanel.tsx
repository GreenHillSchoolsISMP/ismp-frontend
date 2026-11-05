import { useState, type ReactNode } from 'react';
import { ChevronDown, HelpCircle, List, Shield } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

type SectionKey = 'how' | 'faq' | 'privacy';

interface AccordionProps {
  sheetId: string;
  heading: string;
  icon: LucideIcon;
  expanded: boolean;
  onToggle: () => void;
  children: ReactNode;
}

function Accordion({
  sheetId,
  heading,
  icon: Icon,
  expanded,
  onToggle,
  children,
}: AccordionProps) {
  return (
    <div className="pr-acc">
      <button
        type="button"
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

interface AboutSystemPanelProps {
  /** Id the "About the system" chip points at with aria-controls. */
  id: string;
  open: boolean;
}

/**
 * "About the system" drop-down: the three information sections the sidebar
 * used to carry, opened in place under the start screen chips.
 */
export function AboutSystemPanel({ id, open }: AboutSystemPanelProps) {
  const [expanded, setExpanded] = useState<SectionKey | null>('how');

  const toggle = (key: SectionKey) =>
    setExpanded((current) => (current === key ? null : key));

  return (
    <div
      id={id}
      className={`pr-drop${open ? ' open' : ''}`}
      aria-hidden={!open}
      inert={!open}
    >
      <div className="pr-drop-clip">
        <div className="pr-drop-card">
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
          >
            <dl className="pr-faq">
              <dt>Who can see my report?</dt>
              <dd>
                Only the team handling it. Your contact details are never shown on the
                tracker.
              </dd>
              <dt>How long will it take?</dt>
              <dd>
                Urgent reports are looked at first. You’ll see each step as it happens.
              </dd>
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
          </Accordion>

          <Accordion
            sheetId="pr-acc-privacy"
            heading="Your privacy"
            icon={Shield}
            expanded={expanded === 'privacy'}
            onToggle={() => toggle('privacy')}
          >
            <p>
              We use your details only to follow up on your report, in line with the Data
              Protection and Privacy Act, 2019.
            </p>
          </Accordion>
        </div>
      </div>
    </div>
  );
}
