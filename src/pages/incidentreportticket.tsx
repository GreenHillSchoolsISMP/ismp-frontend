import {
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  Check,
  ChevronRight,
  Clock,
  FileText,
  MapPin,
  Paperclip,
  Pause,
  Tag,
  Ticket as TicketIcon,
  Wrench,
} from 'lucide-react';
import { AppHeader } from '../components/AppHeader';
import { BottomNav } from '../components/BottomNav';
import { useTickets, assigneeForCategory } from '../context/AppDataContext';
import type { Ticket, TicketStatus } from '../context/AppDataContext';
import { formatDate, formatRelative } from '../utils/format';
import {
  addTicketCommunication,
  useTicketCommunications,
} from '../utils/ticketCommunications';
import '../styles/brand.css';
import './incidentreportticket.css';

const STEPS: { key: TicketStatus; label: string; hint: string }[] = [
  { key: 'Received', label: 'Reported', hint: 'Ticket logged' },
  { key: 'In Progress', label: 'In progress', hint: 'Team working on it' },
  { key: 'On Hold', label: 'On hold', hint: 'Waiting to continue' },
  { key: 'Resolved', label: 'Resolved', hint: 'Work completed' },
];

function statusModifier(status: TicketStatus): string {
  switch (status) {
    case 'Received':
      return 'reported';
    case 'On Hold':
      return 'on-hold';
    default:
      return status.toLowerCase().replace(/\s+/g, '-');
  }
}

function statusLabel(status: TicketStatus): string {
  switch (status) {
    case 'Received':
      return 'Reported';
    case 'On Hold':
      return 'On hold';
    default:
      return status;
  }
}

function formatSubmitted(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const time = date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${formatDate(iso)} at ${time}`;
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function initialsFor(name: string): string {
  return name
    .replace(/[^A-Za-z\s]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

const Fact = ({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Tag;
  label: string;
  value: string;
}) => (
  <div className="ticket-fact">
    <dt>
      <Icon size={14} aria-hidden="true" />
      {label}
    </dt>
    <dd>{value}</dd>
  </div>
);

/** Detail view for a single ticket, showing everything captured by the form. */
export default function TicketDetailPage() {
  const navigate = useNavigate();
  const { ticketId = '' } = useParams<{ ticketId: string }>();
  const { tickets } = useTickets();
  const ticketCommunications = useTicketCommunications();
  const [feedback, setFeedback] = useState('');
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const ticket = useMemo<Ticket | undefined>(
    () =>
      tickets.find(
        (item) => item.id.toLowerCase() === ticketId.trim().toLowerCase()
      ),
    [tickets, ticketId]
  );

  const attachments = ticket?.attachments ?? [];
  const KindIcon = ticket?.kind === 'service' ? Wrench : AlertTriangle;

  if (!ticket) {
    return (
      <div className="page-shell ticket-page">
        <AppHeader showBack onBack={() => navigate('/requests')} />

        <div className="empty-state">
          <TicketIcon size={26} aria-hidden="true" />
          <h3>Ticket not found</h3>
          <p>
            We couldn&apos;t find a ticket with the reference
            {ticketId ? ` “${ticketId}”` : ''}. It may have been submitted on
            another device.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('/requests')}
          >
            View my requests
          </button>
        </div>

        <BottomNav />
      </div>
    );
  }

  const currentStep = Math.max(
    0,
    STEPS.findIndex((step) => step.key === ticket.status)
  );
  const currentStage = STEPS[currentStep];
  const CurrentStepIcon =
    ticket.status === 'On Hold'
      ? Pause
      : ticket.status === 'Resolved'
        ? Check
        : Clock;

  // Older tickets were stored before routing existed — fall back to the
  // category owner so every ticket still shows who is responsible.
  const assignee =
    ticket.assignee ?? assigneeForCategory(ticket.categoryId, ticket.categoryName);
  const ticketUpdates = ticketCommunications.filter(
    (entry) => entry.ticketId === ticket.id
  );

  const submitFeedback = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!feedback.trim()) return;
    try {
      addTicketCommunication({
        ticketId: ticket.id,
        author: 'Ticket submitter',
        type: 'feedback',
        action: 'Feedback',
        message: feedback,
      });
      setFeedback('');
      setFeedbackError(null);
    } catch (error) {
      setFeedbackError(
        error instanceof Error ? error.message : 'Could not send your feedback.'
      );
    }
  };

  return (
    <div className="page-shell ticket-page">
      <AppHeader showBack onBack={() => navigate('/requests')} />

      <header className="ticket-head">
        <div className="ticket-head__top">
          <span className={`ticket-head__kind ticket-head__kind--${ticket.kind}`}>
            <KindIcon size={14} aria-hidden="true" />
            {ticket.kind === 'incident' ? 'Incident report' : 'Service request'}
          </span>
          <span
            className={`status-pill gh-brand ticket-status-pill ticket-status-pill--${statusModifier(
              ticket.status
            )}`}
          >
            {ticket.status === 'Resolved' && (
              <Check size={12} strokeWidth={3} aria-hidden="true" />
            )}
            {statusLabel(ticket.status)}
          </span>
        </div>

        <h1 className="page-title">{ticket.title}</h1>
        <p className="ticket-head__meta">
          <span className="ticket-head__ref">{ticket.id}</span>
          <span aria-hidden="true">·</span>
          <span>{ticket.categoryName}</span>
          <span aria-hidden="true">·</span>
          <span>{formatRelative(ticket.createdAt)}</span>
        </p>
      </header>

      <section
        className="ticket-card ticket-progress gh-brand"
        aria-label="Ticket progress"
      >
        <h2 className="ticket-card__title">Progress</h2>
        <p className="sr-only">Current stage: {currentStage.label}</p>
        <ol className="ticket-timeline">
          {STEPS.map((step, index) => {
            const state =
              index < currentStep
                ? 'complete'
                : index === currentStep
                  ? 'current'
                  : 'upcoming';
            const hint =
              index === 0
                ? formatSubmitted(ticket.createdAt)
                : index < currentStep
                  ? 'Completed'
                  : index === currentStep
                    ? step.hint
                    : 'Pending';
            const railFilled = index > 0 && index <= currentStep;

            return (
              <li
                key={step.key}
                className={`ticket-step ticket-step--${state}${
                  railFilled ? ' ticket-step--rail-filled' : ''
                }`}
                aria-current={state === 'current' ? 'step' : undefined}
                style={
                  railFilled
                    ? ({
                        '--rail-from': `${((index - 1) / currentStep) * 100}%`,
                        '--rail-to': `${(index / currentStep) * 100}%`,
                      } as CSSProperties)
                    : undefined
                }
              >
                <span className="ticket-step__marker" aria-hidden="true">
                  {state === 'complete' && (
                    <Check size={15} strokeWidth={3} />
                  )}
                  {state === 'current' && (
                    <CurrentStepIcon size={15} strokeWidth={3} />
                  )}
                </span>
                <span className="ticket-step__text">
                  <span className="ticket-step__label">{step.label}</span>
                  <span className="ticket-step__hint">{hint}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="ticket-card" aria-label="Assigned to">
        <h2 className="ticket-card__title">Assigned to</h2>
        <div className="ticket-assignee">
          <span className="ticket-assignee__avatar" aria-hidden="true">
            {initialsFor(assignee.name)}
          </span>
          <span className="ticket-assignee__text">
            <span className="ticket-assignee__name">{assignee.name}</span>
            <span className="ticket-assignee__role">{assignee.role}</span>
          </span>
          <span className="ticket-assignee__team">{assignee.team}</span>
        </div>
      </section>

      <section className="ticket-card" aria-label="Submitted details">
        <h2 className="ticket-card__title">Submitted details</h2>
        <dl className="ticket-facts">
          <Fact
            icon={KindIcon}
            label="Type"
            value={ticket.kind === 'incident' ? 'Incident report' : 'Service request'}
          />
          <Fact icon={Tag} label="Category" value={ticket.categoryName} />
          <Fact icon={Tag} label="Subcategory" value={ticket.subcategory} />
          <Fact icon={Building2} label="Campus" value={ticket.campus} />
          <Fact icon={MapPin} label="Location" value={ticket.location} />
          <Fact
            icon={CalendarClock}
            label="Submitted"
            value={formatSubmitted(ticket.createdAt)}
          />
          {ticket.requiredBy && (
            <Fact
              icon={CalendarClock}
              label="Required by"
              value={formatSubmitted(ticket.requiredBy)}
            />
          )}
        </dl>
      </section>

      <section className="ticket-card" aria-label="Description">
        <h2 className="ticket-card__title">Description</h2>
        <p className="ticket-description">{ticket.description}</p>
      </section>

      <section className="ticket-card" aria-label="Ticket updates and feedback">
        <h2 className="ticket-card__title">Updates and feedback</h2>
        {ticketUpdates.length === 0 ? (
          <p className="ticket-empty">There are no updates or feedback on this ticket yet.</p>
        ) : (
          <ol className="ticket-updates">
            {ticketUpdates.map((update) => (
              <li key={update.id} className="ticket-update">
                <div className="ticket-update__head">
                  <strong>{update.author} · {update.action}</strong>
                  <time dateTime={update.createdAt}>{formatRelative(update.createdAt)}</time>
                </div>
                <p>{update.message}</p>
              </li>
            ))}
          </ol>
        )}

        <form className="ticket-feedback" onSubmit={submitFeedback}>
          <label htmlFor="ticket-feedback-message">Send feedback about this ticket</label>
          <textarea
            id="ticket-feedback-message"
            data-testid="ticket-feedback-message"
            value={feedback}
            onChange={(event) => setFeedback(event.currentTarget.value)}
            placeholder="Share feedback or ask a question about this ticket..."
            rows={3}
          />
          {feedbackError && <p className="ticket-feedback__error" role="alert">{feedbackError}</p>}
          <button
            type="submit"
            className="btn btn-primary"
            data-testid="ticket-feedback-submit"
            disabled={!feedback.trim()}
          >
            Send feedback
          </button>
        </form>
      </section>

      <section className="ticket-card" aria-label="Attachments">
        <h2 className="ticket-card__title">
          Attachments
          <span className="ticket-card__count">{attachments.length}</span>
        </h2>

        {attachments.length === 0 ? (
          <p className="ticket-empty">No files were attached to this ticket.</p>
        ) : (
          <ul className="ticket-attachments">
            {attachments.map((file, index) => (
              <li key={`${file.name}-${index}`} className="ticket-attachment">
                <span className="ticket-attachment__icon">
                  <FileText size={16} aria-hidden="true" />
                </span>
                <span className="ticket-attachment__text">
                  <span className="ticket-attachment__name" title={file.name}>
                    {file.name}
                  </span>
                  <span className="ticket-attachment__meta">
                    {[formatFileSize(file.size), file.type]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="ticket-actions">
        <button
          type="button"
          className="btn btn-ghost btn-block"
          onClick={() => navigate('/requests')}
        >
          <Paperclip size={16} aria-hidden="true" />
          Back to my requests
        </button>
        <button
          type="button"
          className="btn btn-primary btn-block"
          onClick={() =>
            navigate(
              ticket.kind === 'incident' ? '/report-incident' : '/request-service'
            )
          }
        >
          {ticket.kind === 'incident'
            ? 'Report another incident'
            : 'Request another service'}
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>

      <BottomNav />
    </div>
  );
}
