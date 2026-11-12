import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { PUBLIC_TICKET_STAGES, TICKET_STAGES } from './types';
import type { TicketPerson, TicketStage, TicketView } from './types';
import '../../styles/brand.css';
import './TicketTracker.css';

export interface TicketTrackerProps {
  ticket: TicketView;
  variant: 'public' | 'staff';
  /**
   * The tracker draws the only heading on the ticket, so a page whose title is
   * the ticket title passes 1; everywhere else it stays a section heading.
   */
  titleLevel?: 1 | 2;
  /** Staff only, and only when the page already supports the action. */
  onMessageAssignee?: (assignee: TicketPerson) => void;
  onAddAttachment?: () => void;
  onViewAttachments?: () => void;
  onSendUpdate?: (message: string) => void | Promise<void>;
}

type TabKey = 'details' | 'updates' | 'attachments';

const DATE_TIME = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const STEP_DATE = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

function toDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function formatDateTime(value: string | undefined): string | undefined {
  const date = toDate(value);
  return date ? DATE_TIME.format(date) : undefined;
}

function formatStepDate(value: string | undefined): string | undefined {
  const date = toDate(value);
  return date ? STEP_DATE.format(date) : undefined;
}

/** Names are shown, ids are not. */
function safeName(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed || /^\d+$/.test(trimmed)) return undefined;
  return trimmed;
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? '' : '';
  return `${first}${last}`.toUpperCase();
}

function formatSize(bytes: number | undefined): string | undefined {
  if (bytes === undefined || Number.isNaN(bytes)) return undefined;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** "180 KB · image/jpeg", or whichever half the data actually provides. */
function fileMeta(
  size: number | undefined,
  type: string | undefined
): string | undefined {
  const parts = [formatSize(size), type?.trim()].filter(Boolean);
  return parts.length ? parts.join(' · ') : undefined;
}

type StepState = 'done' | 'current' | 'todo';

function pillFor(status: TicketStage): string {
  if (status === 'In progress' || status === 'Resolved' || status === 'Closed') {
    return 'progress';
  }
  if (status === 'On hold') return 'hold';
  return 'reported';
}

/**
 * Staff call the first stage by the ticket type: an incident is opened, a
 * service request is submitted. The public tracker keeps "Reported".
 */
function firstStageLabel(ticket: TicketView): string {
  if (ticket.kind === 'incident') return 'Opened';
  if (ticket.kind === 'service') return 'Submitted';
  if (/^INC-/i.test(ticket.ticketNumber)) return 'Opened';
  if (/^REQ-/i.test(ticket.ticketNumber)) return 'Submitted';
  return 'Reported';
}

function stageLabel(
  stage: TicketStage,
  ticket: TicketView,
  isStaff: boolean
): string {
  if (isStaff && stage === 'Reported') return firstStageLabel(ticket);
  return stage;
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
      <path
        d="M5 12.5l4.2 4.2L19 7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 7.5V12l3 2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
      <path d="M9 6v12M15 6v12" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function DepartmentIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        d="M4 20V6.5L12 3l8 3.5V20M9 20v-5h6v5M8 9h2M14 9h2M8 12h2M14 12h2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LocationIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        d="M12 21s7-5.6 7-11a7 7 0 10-14 0c0 5.4 7 11 7 11z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="10" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function PriorityIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        d="M6 21V4m0 0h11l-2.2 3.5L17 11H6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        d="M4 12l16-7-7 16-2-7-7-2z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function currentIcon(status: TicketStage): ReactNode {
  if (status === 'Resolved' || status === 'Closed') return <CheckIcon />;
  if (status === 'On hold') return <PauseIcon />;
  return <ClockIcon />;
}

interface FactProps {
  icon: ReactNode;
  label: string;
  value: string;
  detail?: string;
}

function Fact({ icon, label, value, detail }: FactProps) {
  return (
    <li className="tt-fact">
      <span className="tt-fact-icon">{icon}</span>
      <span className="tt-fact-body">
        <span className="tt-fact-label">{label}</span>
        <span className="tt-fact-value">{value}</span>
        {detail ? <span className="tt-fact-detail">{detail}</span> : null}
      </span>
    </li>
  );
}

function PersonAvatar({ person }: { person: TicketPerson }) {
  return (
    <span className="tt-avatar" aria-hidden="true">
      {person.avatarUrl ? (
        <img className="tt-avatar-img" src={person.avatarUrl} alt="" />
      ) : (
        initialsOf(person.name)
      )}
    </span>
  );
}

export function TicketTracker({
  ticket,
  variant,
  titleLevel = 2,
  onMessageAssignee,
  onAddAttachment,
  onViewAttachments,
  onSendUpdate,
}: TicketTrackerProps) {
  const baseId = useId();
  const [activeTab, setActiveTab] = useState<TabKey>('details');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string>();

  const isStaff = variant === 'staff';
  const TitleTag = titleLevel === 1 ? 'h1' : 'h2';
  const stages = isStaff ? TICKET_STAGES : PUBLIC_TICKET_STAGES;
  const currentIndex = Math.max(
    0,
    stages.findIndex((stage) => stage === ticket.status)
  );
  const currentLabel = stageLabel(ticket.status, ticket, isStaff);

  const visibleUpdates = isStaff
    ? ticket.updates
    : ticket.updates.filter((update) => !update.internal);

  const latestUpdate = visibleUpdates[0];
  const latestDate = formatDateTime(latestUpdate?.at);
  const kindLabel =
    ticket.kind === 'incident'
      ? 'Incident'
      : ticket.kind === 'service'
        ? 'Service request'
        : undefined;

  /** Names the headline, so it is clear it is the title of the report. */
  const titleLabel =
    ticket.kind === 'incident'
      ? 'Incident title'
      : ticket.kind === 'service'
        ? 'Request title'
        : 'Title';

  const category = safeName(ticket.category);
  const department = safeName(ticket.department);
  const subcategory = safeName(ticket.subcategory);
  const campus = safeName(ticket.campus);

  const facts: { key: string; icon: ReactNode; label: string; value: string; detail?: string }[] = [];
  // The team is an internal detail: the person who reported sees the category
  // (the kind of problem) instead, and the staff still see the team.
  if (isStaff && department) {
    facts.push({
      key: 'department',
      icon: <DepartmentIcon />,
      label: 'Department',
      value: department,
    });
  }
  if (!isStaff && category) {
    facts.push({
      key: 'category',
      icon: <DepartmentIcon />,
      label: 'Category',
      value: category,
    });
  }
  if (ticket.location) {
    facts.push({
      key: 'location',
      icon: <LocationIcon />,
      label: 'Location',
      value: ticket.location,
      detail: campus,
    });
  } else if (!isStaff && campus) {
    facts.push({
      key: 'campus',
      icon: <LocationIcon />,
      label: 'Campus',
      value: campus,
    });
  }
  if (isStaff && ticket.priority) {
    facts.push({
      key: 'priority',
      icon: <PriorityIcon />,
      label: 'Priority',
      value: ticket.priority,
    });
  }

  // The public screen shows these facts above, so a details card would only
  // push the progress off the page.
  const details: { label: string; value: string }[] = [];
  const addDetail = (label: string, value: string | undefined) => {
    if (isStaff && value) details.push({ label, value });
  };
  addDetail('Department', department);
  addDetail('Category', category);
  addDetail('Campus', campus);
  addDetail('Location', ticket.location?.trim());
  addDetail('Last updated', formatDateTime(ticket.lastUpdated));
  addDetail('Type', kindLabel);
  if (isStaff) {
    addDetail('Priority', ticket.priority?.trim());
    addDetail('Subcategory', subcategory);
    addDetail('Submitted', formatDateTime(ticket.submittedAt));
    addDetail('Required by', formatDateTime(ticket.requiredBy));
  }

  const allTabs: { key: TabKey; label: string; available: boolean }[] = [
    { key: 'details', label: 'Details', available: isStaff },
    {
      key: 'updates',
      label: 'Updates',
      available: isStaff && visibleUpdates.length > 0,
    },
    {
      key: 'attachments',
      label: 'Attachments',
      available: isStaff && ticket.attachments.length > 0,
    },
  ];
  const tabs = allTabs.filter((tab) => tab.available);
  const hasTabs = tabs.length > 1;

  const shownTab = tabs.some((tab) => tab.key === activeTab) ? activeTab : 'details';
  const assignee = ticket.assignee;
  /** Older updates, for the public screen to open on request. */
  const earlierUpdates = isStaff ? [] : visibleUpdates.slice(1);
  const showAttachmentsCard =
    isStaff && (ticket.attachments.length > 0 || Boolean(onAddAttachment));

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || !onSendUpdate || sending) return;

    setSending(true);
    setSendError(undefined);
    try {
      await onSendUpdate(message);
      setDraft('');
    } catch {
      setSendError('Your update could not be sent. Please try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <article className={`tt gh-brand tt--${variant}`} aria-labelledby={`${baseId}-title`}>
      <header className="tt-head">
        <div className="tt-head-top">
          <p className="tt-number">
            <span className="tt-number-label">Ticket #</span>
            <span className="tt-number-value">{ticket.ticketNumber}</span>
          </p>
          <span className={`tt-pill tt-pill--${pillFor(ticket.status)}`}>
            {ticket.status === 'Resolved' || ticket.status === 'Closed' ? (
              <CheckIcon />
            ) : null}
            {currentLabel}
          </span>
        </div>
        <p className="tt-eyebrow tt-title-label">{titleLabel}</p>
        <TitleTag className="tt-title" id={`${baseId}-title`}>
          {ticket.title}
        </TitleTag>
      </header>

      {facts.length ? (
        <ul className="tt-facts">
          {facts.map((fact) => (
            <Fact
              key={fact.key}
              icon={fact.icon}
              label={fact.label}
              value={fact.value}
              detail={fact.detail}
            />
          ))}
        </ul>
      ) : null}

      <section className="tt-tracker" aria-label="Ticket progress">
        <p className="sr-only">Current stage: {currentLabel}</p>
        <div className="tt-track">
          <span className="tt-rail" aria-hidden="true">
            <span
              className="tt-rail-fill"
              style={{
                width: `${(currentIndex / (stages.length - 1)) * 100}%`,
              }}
            />
          </span>
          <ol className={`tt-steps${isStaff ? ' tt-steps--five' : ''}`}>
            {stages.map((stage, index) => {
              const state: StepState =
                index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'todo';
              const reached = index <= currentIndex;
              const stepDate = reached ? formatStepDate(ticket.stageDates?.[stage]) : undefined;

              return (
                <li
                  key={stage}
                  className={`tt-step tt-step--${state}`}
                  aria-current={state === 'current' ? 'step' : undefined}
                >
                  <span className={`tt-dot tt-dot--${state}`}>
                    {state === 'done' ? <CheckIcon /> : null}
                    {state === 'current' ? currentIcon(ticket.status) : null}
                  </span>
                  <span className="tt-step-label">
                    {stageLabel(stage, ticket, isStaff)}
                  </span>
                  <span className="tt-step-date">{stepDate ?? '\u00a0'}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {latestUpdate ? (
        <section className="tt-latest" aria-label="Latest update">
          <p className="tt-eyebrow">Latest update</p>
          <p className="tt-latest-message">{latestUpdate.message}</p>
          {latestUpdate.author || latestDate ? (
            <p className="tt-latest-meta">
              {latestUpdate.author ? <span>{latestUpdate.author}</span> : null}
              {latestUpdate.author && latestDate ? <span aria-hidden="true"> · </span> : null}
              {latestDate ? <time dateTime={latestUpdate.at}>{latestDate}</time> : null}
            </p>
          ) : null}
        </section>
      ) : null}

      {hasTabs ? (
        <div className="tt-tabs" role="tablist" aria-label="Ticket information">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.key}`}
              className={`tt-tab${shownTab === tab.key ? ' tt-tab--active' : ''}`}
              aria-selected={shownTab === tab.key}
              aria-controls={`${baseId}-panel-${tab.key}`}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      ) : null}

      {isStaff || assignee || shownTab !== 'details' ? (
      <div
        className="tt-panel"
        role="tabpanel"
        id={`${baseId}-panel-${shownTab}`}
        aria-labelledby={hasTabs ? `${baseId}-tab-${shownTab}` : undefined}
      >
        {shownTab === 'details' ? (
          <div className="tt-cards">
            {details.length ? (
              <section className="tt-card">
                <h3 className="tt-card-title">Ticket details</h3>
                <dl className="tt-list">
                  {details.map((entry) => (
                    <div className="tt-row" key={entry.label}>
                      <dt className="tt-row-label">{entry.label}</dt>
                      <dd className="tt-row-value">{entry.value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null}

            {/* The public data has no assignee at all, so the card is left out
                rather than claiming nobody is working on the ticket. */}
            {isStaff || assignee ? (
              <section className="tt-card">
                <h3 className="tt-card-title">Assigned to</h3>
                {assignee ? (
                  <div className="tt-person">
                    {isStaff ? <PersonAvatar person={assignee} /> : null}
                    <div className="tt-person-body">
                      <p className="tt-person-name">
                        {isStaff ? assignee.name : firstName(assignee.name)}
                      </p>
                      {assignee.role ? (
                        <p className="tt-person-meta">{assignee.role}</p>
                      ) : null}
                      {isStaff && assignee.department ? (
                        <p className="tt-person-meta">{assignee.department}</p>
                      ) : null}
                    </div>
                    {isStaff && onMessageAssignee ? (
                      <button
                        type="button"
                        className="tt-btn tt-btn--quiet"
                        onClick={() => onMessageAssignee(assignee)}
                      >
                        Message
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <p className="tt-empty">Not yet assigned</p>
                )}
              </section>
            ) : null}

            {isStaff && ticket.reportedBy ? (
              <section className="tt-card">
                <h3 className="tt-card-title">Reported by</h3>
                <div className="tt-person">
                  <PersonAvatar person={ticket.reportedBy} />
                  <div className="tt-person-body">
                    <p className="tt-person-name">{ticket.reportedBy.name}</p>
                    {ticket.reportedBy.role ? (
                      <p className="tt-person-meta">{ticket.reportedBy.role}</p>
                    ) : null}
                  </div>
                </div>
              </section>
            ) : null}

            {isStaff && ticket.description ? (
              <section className="tt-card">
                <h3 className="tt-card-title">Description</h3>
                <p className="tt-description">{ticket.description}</p>
              </section>
            ) : null}

            {showAttachmentsCard ? (
              <section className="tt-card">
                <div className="tt-card-head">
                  <h3 className="tt-card-title">
                    Attachments ({ticket.attachmentCount ?? ticket.attachments.length})
                  </h3>
                  {onViewAttachments && ticket.attachments.length ? (
                    <button type="button" className="tt-link" onClick={onViewAttachments}>
                      View all
                    </button>
                  ) : null}
                  {onAddAttachment ? (
                    <button type="button" className="tt-link" onClick={onAddAttachment}>
                      Add attachment
                    </button>
                  ) : null}
                </div>
                {ticket.attachments.length && !onViewAttachments ? (
                  <ul className="tt-files">
                    {ticket.attachments.map((file) => {
                      const meta = fileMeta(file.size, file.type);
                      return (
                        <li className="tt-file" key={file.name}>
                          <span className="tt-file-name">{file.name}</span>
                          {meta ? <span className="tt-file-meta">{meta}</span> : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </section>
            ) : null}
          </div>
        ) : null}

        {shownTab === 'updates' ? (
          <section className="tt-card">
            <h3 className="tt-card-title">Updates</h3>
            <ol className="tt-updates">
              {visibleUpdates.map((update) => {
                const at = formatDateTime(update.at);
                return (
                  <li className="tt-update" key={update.id}>
                    <p className="tt-update-message">{update.message}</p>
                    {update.author || at ? (
                      <p className="tt-update-meta">
                        {update.author ? <span>{update.author}</span> : null}
                        {update.author && at ? <span aria-hidden="true"> · </span> : null}
                        {at ? <time dateTime={update.at}>{at}</time> : null}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </section>
        ) : null}

        {shownTab === 'attachments' && isStaff ? (
          <section className="tt-card">
            <h3 className="tt-card-title">Attachments</h3>
            <ul className="tt-files">
              {ticket.attachments.map((file) => {
                const meta = fileMeta(file.size, file.type);
                return (
                  <li className="tt-file" key={file.name}>
                    <span className="tt-file-name">{file.name}</span>
                    {meta ? <span className="tt-file-meta">{meta}</span> : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </div>
      ) : null}

      {earlierUpdates.length ? (
        <details className="tt-history">
          <summary>Earlier updates ({earlierUpdates.length})</summary>
          <ol className="tt-updates">
            {earlierUpdates.map((update) => {
              const at = formatDateTime(update.at);
              return (
                <li className="tt-update" key={update.id}>
                  <p className="tt-update-message">{update.message}</p>
                  {at ? (
                    <p className="tt-update-meta">
                      <time dateTime={update.at}>{at}</time>
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </details>
      ) : null}

      {isStaff && onSendUpdate ? (
        <form className="tt-composer" onSubmit={handleSend}>
          <label className="sr-only" htmlFor={`${baseId}-composer`}>
            Add an update or message
          </label>
          <input
            id={`${baseId}-composer`}
            className="tt-composer-input"
            type="text"
            value={draft}
            placeholder="Add an update or message…"
            onChange={(event) => setDraft(event.target.value)}
            disabled={sending}
          />
          <button
            className="tt-composer-send"
            type="submit"
            aria-label="Send update"
            disabled={sending || !draft.trim()}
          >
            <SendIcon />
          </button>
          {sendError ? (
            <p className="tt-composer-error" role="alert">
              {sendError}
            </p>
          ) : null}
        </form>
      ) : null}
    </article>
  );
}

export default TicketTracker;
