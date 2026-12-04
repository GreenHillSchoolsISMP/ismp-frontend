import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Clock3,
  Flag,
  Loader2,
  MapPin,
  MessageSquare,
  Paperclip,
  RefreshCw,
  Send,
  User,
  X,
} from "lucide-react";
import type { Ticket, TicketStatus, TicketUpdate } from "./requestTypes";
import { useRequestDetail } from "./useRequestDetail";
import { isApiError } from "./apiErrors";
import { useOptionalUser } from "../../context/UserContext";
import { TICKET_PAGE_ROLES } from "../../utils/roleAccess";
import {
  APPROVAL_LABELS,
  formatDate,
  formatDateTime,
  formatRelativeTime,
  kindLabel,
  needsReporterAction,
  priorityLabel,
} from "./requestFormat";
import { AttachmentList } from "./components/AttachmentList";
import { ErrorState } from "./components/ErrorState";
import { StatusPill } from "./components/StatusPill";
import { TicketRating } from "./components/TicketRating";
import { RequestCertificatePanel } from "./RequestCertificatePanel";
import { TypeBadge } from "./components/TypeBadge";
import { AppHeader } from "../../components/AppHeader";
import { BottomNav } from "../../components/BottomNav";
import "./RequestsShared.css";
import "./RequestDetail.css";

type TabKey = "details" | "updates" | "attachments";

interface DetailStep {
  label: string;
  statuses: TicketStatus[];
  /** Timeline label that marks this step as reached. */
  match: RegExp;
}

/** Service requests pass through an approval gate before work starts. */
const SERVICE_STEPS: DetailStep[] = [
  { label: "Submitted", statuses: ["submitted"], match: /submitted/i },
  {
    label: "Pending approval",
    statuses: ["pending-approval"],
    match: /approval|review|information/i,
  },
  { label: "Approved", statuses: ["approved"], match: /approved/i },
  {
    label: "In progress",
    statuses: ["in-progress"],
    match: /progress|assigned/i,
  },
  {
    label: "Completed",
    statuses: ["completed"],
    match: /completed|resolved/i,
  },
  { label: "Closed", statuses: ["closed"], match: /closed/i },
];

/** Incidents go straight to review. */
const INCIDENT_STEPS: DetailStep[] = [
  { label: "Reported", statuses: ["submitted"], match: /reported|submitted/i },
  {
    label: "Under review",
    statuses: ["pending-approval"],
    match: /review|information|pending/i,
  },
  {
    label: "In progress",
    statuses: ["approved", "in-progress"],
    match: /progress|assigned/i,
  },
  {
    label: "Resolved",
    statuses: ["completed"],
    match: /completed|resolved/i,
  },
  { label: "Closed", statuses: ["closed"], match: /closed/i },
];

const serviceDetailLabel = (key: string) =>
  key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const serviceDetailValue = (value: unknown): string => {
  if (Array.isArray(value)) return value.map(serviceDetailValue).filter(Boolean).join(', ');
  if (value && typeof value === 'object') return JSON.stringify(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return value == null ? '' : String(value);
};

/** A rejected request stops where it was declined. */
const REJECTED_STEPS: DetailStep[] = [
  { label: "Submitted", statuses: ["submitted"], match: /submitted|reported/i },
  {
    label: "Under review",
    statuses: ["pending-approval"],
    match: /review|approval|information|pending/i,
  },
  {
    label: "Rejected",
    statuses: ["rejected"],
    match: /reject|declin|duplicate/i,
  },
];

function stepsFor(ticket: Ticket): DetailStep[] {
  if (ticket.status === "rejected") return REJECTED_STEPS;
  return ticket.kind === "service" ? SERVICE_STEPS : INCIDENT_STEPS;
}

function currentStepIndex(steps: DetailStep[], status: TicketStatus): number {
  const index = steps.findIndex((step) => step.statuses.includes(status));
  return index === -1 ? 0 : index;
}

/** When the timeline says the request reached this step. */
function stepTimestamp(ticket: Ticket, step: DetailStep): string | null {
  for (let index = ticket.timeline.length - 1; index >= 0; index -= 1) {
    if (step.match.test(ticket.timeline[index].label)) {
      return ticket.timeline[index].at;
    }
  }
  return null;
}

/**
 * The full record for one incident or service request: lifecycle progress,
 * the assigned team, the approval decision, the description, attachments,
 * the update history and a composer for new messages.
 */
export function RequestDetail() {
  const { ticketId } = useParams<{ ticketId: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  // The list passes the row it already loaded so the page paints immediately.
  // Some dashboards pass only `{ id }`; that is not a record this page can
  // draw, so it is ignored and the page waits for the detail request instead.
  const passed = (location.state as { ticket?: Partial<Ticket> } | null)
    ?.ticket;
  const summary =
    passed && Array.isArray(passed.timeline) && Array.isArray(passed.attachments)
      ? (passed as Ticket)
      : null;
  const target = useMemo(
    () => (ticketId ? { id: ticketId, kind: summary?.kind } : null),
    [ticketId, summary?.kind],
  );

  const backRef = useRef<HTMLButtonElement>(null);
  const stepsRef = useRef<HTMLOListElement>(null);
  const { detail, loading, error, retry } = useRequestDetail(target, summary);

  // A ticket that was assigned to someone on the team (a notification says so)
  // is not one they submitted, so this page cannot find it for them. Send them
  // to the ticket's work page instead of showing "not found".
  const role = useOptionalUser()?.profile.role ?? "";
  useEffect(() => {
    if (!ticketId || !isApiError(error) || error.status !== 404) return;
    if (!TICKET_PAGE_ROLES.includes(role)) return;
    navigate(`/officer/tickets/${encodeURIComponent(ticketId)}`, {
      replace: true,
      state: location.state,
    });
  }, [error, role, ticketId, navigate, location.state]);

  const [tab, setTab] = useState<TabKey>("details");
  const [responded, setResponded] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<TicketUpdate[]>([]);
  const [listedCount, setListedCount] = useState<number | null>(null);

  /** Where the person came from (the notifications page, say); back and the X return there. */
  const from = (location.state as { from?: string } | null)?.from;
  const goBack = () => navigate(from ?? "/requests");
  const backLabel =
    from === "/notifications"
      ? "Notifications"
      : from === "/admin"
        ? "Dashboard"
        : "All requests";

  // Fall back to the list row while the detail request is in flight.
  const record = detail ?? summary;
  const pageClassName = `page-shell ticket-detail-page${
    from === "/admin" ? " ticket-detail-page--admin" : ""
  }${record?.kind === "service" ? " ticket-detail-page--service" : ""}`;

  const steps = useMemo(() => (record ? stepsFor(record) : []), [record]);
  const currentStep = record ? currentStepIndex(steps, record.status) : 0;
  const needsAction = record ? needsReporterAction(record) : false;
  const isRejected = record?.status === "rejected";

  const history = record ? [...messages, ...record.timeline] : messages;

  // On narrow screens the track scrolls sideways: keep the live step in view.
  useEffect(() => {
    const track = stepsRef.current;
    if (!track) return;
    const current = track.querySelector<HTMLElement>(".detail-step.is-current");
    if (!current || track.scrollWidth <= track.clientWidth) return;
    const centred =
      current.offsetLeft - (track.clientWidth - current.offsetWidth) / 2;
    track.scrollLeft = Math.max(0, centred);
  }, [currentStep, record?.id]);

  // The record has just been replaced, so move focus to the page's first control.
  useEffect(() => {
    backRef.current?.focus();
  }, [record?.id]);

  const handleSend = (event: FormEvent) => {
    event.preventDefault();
    const note = draft.trim();
    if (!note) return;

    setMessages((previous) => [
      { at: new Date().toISOString(), label: "You replied", note },
      ...previous,
    ]);
    setDraft("");
    setTab("updates");
  };

  // A different ticket has its own files: forget the count of the last one.
  useEffect(() => {
    setListedCount(null);
  }, [record?.id]);

  if (!record) {
    return (
      <div className={pageClassName}>
        <AppHeader title="Ticket details" subtitle="Loading ticket…" />
        <main className="detail-page">
          <button
            ref={backRef}
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={goBack}
          >
            <ArrowLeft size={17} aria-hidden="true" />
            {backLabel}
          </button>

          {error ? (
            <ErrorState
              error={error}
              onRetry={retry}
              title="Could not load this request"
            />
          ) : (
            <p className="detail-loading" role="status" aria-live="polite">
              <Loader2 size={14} className="is-spinning" aria-hidden="true" />
              Loading request…
            </p>
          )}
        </main>
        <BottomNav />
      </div>
    );
  }

  const attachmentTotal =
    listedCount ??
    (record.attachments.length > 0
      ? record.attachments.length
      : (record.attachmentCount ?? 0));

  return (
    <div className={pageClassName}>
      <AppHeader
        title="Ticket details"
        subtitle={`${record.id} · ${record.status}`}
      />
      <div className="detail-page">
        <div className="detail-bar">
          <button
            ref={backRef}
            type="button"
            className="detail-bar__back"
            onClick={goBack}
          >
            <ArrowLeft size={17} aria-hidden="true" />
            {backLabel}
          </button>

          <div className="detail-bar__side">
            <span className="detail-bar__updated">
              Updated {formatRelativeTime(record.lastUpdatedAt)}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={retry}
              disabled={loading}
            >
              <RefreshCw
                size={14}
                className={loading ? "is-spinning" : undefined}
                aria-hidden="true"
              />
              {loading ? "Refreshing…" : "Refresh"}
            </button>
            <button
              type="button"
              className="detail-bar__close"
              onClick={goBack}
              aria-label="Close ticket details"
              title="Close"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <article className="detail-sheet">
          <header className="detail-head">
            <div className="detail-head__main">
              {record.kind !== "service" && (
                <>
                  <span className="detail-head__label">Ticket # </span>
                  <span className="detail-head__id">{record.id}</span>
                </>
              )}
              <h2 className="detail-head__title">{record.title}</h2>

              <ul className="detail-head__meta">
                <li>
                  <TypeBadge kind={record.kind} />
                </li>
                {record.kind !== "service" && (
                  <li>
                    <MapPin size={14} strokeWidth={2} aria-hidden="true" />
                    {record.location}
                  </li>
                )}
                <li>
                  <Flag size={14} strokeWidth={2} aria-hidden="true" />
                  {priorityLabel(record.priority)} priority
                </li>
              </ul>
            </div>

            <div className="detail-head__side">
              <StatusPill status={record.status} />
              {record.requiredBy && (
                <span className="detail-head__due">
                  <Clock3 size={12} aria-hidden="true" />
                  Needed by {formatDate(record.requiredBy)}
                </span>
              )}
            </div>
          </header>

          {loading && (
            <p className="detail-loading" role="status" aria-live="polite">
              <Loader2 size={14} className="is-spinning" aria-hidden="true" />
              Loading full request details…
            </p>
          )}

          {Boolean(error) && (
            <ErrorState
              error={error}
              onRetry={retry}
              compact
              title="Could not load the full record"
            />
          )}

          <ol
            className="detail-steps"
            aria-label="Request progress"
            ref={stepsRef}
          >
            {steps.map((step, index) => {
              const state =
                index < currentStep
                  ? "is-done"
                  : index === currentStep
                    ? "is-current"
                    : "is-upcoming";
              const at = stepTimestamp(record, step);

              return (
                <li
                  key={step.label}
                  className={`detail-step ${state}`}
                  aria-current={index === currentStep ? "step" : undefined}
                >
                  <span className="detail-step__marker" aria-hidden="true">
                    {index < currentStep ? (
                      <Check size={13} strokeWidth={3} />
                    ) : (
                      <span className="detail-step__inner" />
                    )}
                  </span>
                  <span className="detail-step__label">{step.label}</span>
                  <span className="detail-step__date">
                    {at ? formatDateTime(at) : "—"}
                  </span>
                </li>
              );
            })}
          </ol>

          <div
            className="detail-tabs"
            role="tablist"
            aria-label="Request sections"
          >
            <button
              type="button"
              role="tab"
              id="tab-details"
              aria-selected={tab === "details"}
              aria-controls="panel-details"
              className={`detail-tab${tab === "details" ? " is-active" : ""}`}
              onClick={() => setTab("details")}
            >
              Details
            </button>
            <button
              type="button"
              role="tab"
              id="tab-updates"
              aria-selected={tab === "updates"}
              aria-controls="panel-updates"
              className={`detail-tab${tab === "updates" ? " is-active" : ""}`}
              onClick={() => setTab("updates")}
            >
              Updates
              <span className="detail-tab__count">{history.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              id="tab-attachments"
              aria-selected={tab === "attachments"}
              aria-controls="panel-attachments"
              className={`detail-tab${tab === "attachments" ? " is-active" : ""}`}
              onClick={() => setTab("attachments")}
            >
              Attachments
              <span className="detail-tab__count">{attachmentTotal}</span>
            </button>
          </div>

          {tab === "details" && (
            <div
              className="detail-panel"
              role="tabpanel"
              id="panel-details"
              aria-labelledby="tab-details"
            >
              {needsAction && record.actionRequired && (
                <div className="detail-action">
                  <AlertCircle size={19} aria-hidden="true" />
                  <div className="detail-action__content">
                    <strong>Action required</strong>
                    <p>{record.actionRequired.message}</p>
                    {responded ? (
                      <p className="detail-action__done">
                        <CheckCircle2 size={15} aria-hidden="true" />
                        Response recorded — the team will pick this up shortly.
                      </p>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => setResponded(true)}
                      >
                        {record.actionRequired.cta}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {record.approval && (
                <div
                  className={`detail-approval detail-approval--${record.approval.state}`}
                  role="group"
                  aria-label="Approval"
                >
                  <span className="detail-approval__icon" aria-hidden="true">
                    {record.approval.state === "approved" && (
                      <CheckCircle2 size={17} />
                    )}
                    {record.approval.state === "rejected" && <Ban size={17} />}
                    {record.approval.state === "pending" && (
                      <Clock3 size={17} />
                    )}
                  </span>
                  <div className="detail-approval__body">
                    <strong>
                      {APPROVAL_LABELS[record.approval.state]}
                      {(record.approval.approver || record.approval.role) && (
                        <span className="detail-approval__who">
                          {" "}
                          ·{" "}
                          {[record.approval.approver, record.approval.role]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                      )}
                    </strong>
                    {record.approval.decidedAt && (
                      <time dateTime={record.approval.decidedAt}>
                        {formatDateTime(record.approval.decidedAt)}
                      </time>
                    )}
                    {record.approval.comment && (
                      <p>{record.approval.comment}</p>
                    )}
                  </div>
                </div>
              )}

              {record.declineReason && (
                <div className="detail-resolution" role="note" data-testid="decline-reason">
                  <Ban size={17} aria-hidden="true" />
                  <div>
                    <strong>Why it was declined</strong>
                    <p>{record.declineReason}</p>
                  </div>
                </div>
              )}

              {isRejected && record.resolution && (
                <div className="detail-resolution" role="note">
                  <Ban size={17} aria-hidden="true" />
                  <div>
                    <strong>Why this was rejected</strong>
                    <p>{record.resolution}</p>
                  </div>
                </div>
              )}

              {!isRejected && record.resolution && (
                <div
                  className="detail-resolution detail-resolution--positive"
                  role="note"
                >
                  <CheckCircle2 size={17} aria-hidden="true" />
                  <div>
                    <strong>Outcome</strong>
                    <p>{record.resolution}</p>
                  </div>
                </div>
              )}

              {record.status === "completed" && (
                <TicketRating ticketId={record.id} />
              )}

              <RequestCertificatePanel requestNumber={record.id} />

              <div className="detail-grid">
                <section className="detail-card detail-card--assignee">
                  <h2 className="detail-card__title">Assigned to</h2>
                  {record.assignee ? (
                    <div className="detail-person">
                      <span
                        className="detail-person__avatar"
                        aria-hidden="true"
                      >
                        {record.assignee.initials}
                      </span>
                      <span className="detail-person__body">
                        <strong>{record.assignee.name}</strong>
                        {record.assignee.team && (
                          <small>{record.assignee.team}</small>
                        )}
                      </span>
                      <button type="button" className="detail-person__action">
                        <MessageSquare size={14} aria-hidden="true" />
                        Message
                      </button>
                    </div>
                  ) : (
                    <p className="detail-muted">
                      {record.isAssigned === false
                        ? "Not assigned yet."
                        : "No assignee details are available."}
                    </p>
                  )}
                </section>

                <section className="detail-card">
                  <h2 className="detail-card__title">
                    {kindLabel(record.kind)} details
                  </h2>
                  <dl className="detail-pairs">
                    <div>
                      <dt>{record.kind === "service" ? "Requested" : "Reported"}</dt>
                      <dd>{formatDateTime(record.requestedAt)}</dd>
                    </div>
                    <div>
                      <dt>Category</dt>
                      <dd>{record.category}</dd>
                    </div>
                    {record.service && (
                      <div>
                        <dt>Service</dt>
                        <dd>{record.service}</dd>
                      </div>
                    )}
                    <div>
                      <dt>Reference</dt>
                      <dd>{record.id}</dd>
                    </div>
                  </dl>
                </section>

                <section className="detail-card">
                  <h2 className="detail-card__title">
                    {record.kind === "service" ? "Requested by" : "Reported by"}
                  </h2>
                  <div className="detail-person">
                    <span
                      className="detail-person__avatar detail-person__avatar--alt"
                      aria-hidden="true"
                    >
                      <User size={15} />
                    </span>
                    <span className="detail-person__body">
                      <strong>{record.requester.name}</strong>
                      <small>{record.requester.department}</small>
                      {record.requester.email && (
                        <small>{record.requester.email}</small>
                      )}
                    </span>
                  </div>
                </section>

                {record.kind !== "service" && (
                  <section className="detail-card">
                    <h2 className="detail-card__title">Location</h2>
                    <p className="detail-card__location">
                      <MapPin size={15} aria-hidden="true" />
                      {record.location}
                    </p>
                  </section>
                )}
              </div>

              {record.kind === 'service' && (
                <section className="detail-card detail-card--block" aria-label="Service requirement">
                  <h2 className="detail-card__title">Service requirement</h2>
                  <dl className="detail-pairs">
                    {record.requiredBy && <div><dt>Required date</dt><dd>{formatDate(record.requiredBy)}</dd></div>}
                    {record.serviceLocation && <div><dt>Location</dt><dd>{record.serviceLocation}</dd></div>}
                    {record.description && <div><dt>Purpose / justification</dt><dd>{record.description}</dd></div>}
                    {Object.entries(record.serviceDetails ?? {}).map(([key, value]) => {
                      const displayValue = serviceDetailValue(value);
                      if (!displayValue.trim()) return null;
                      return (
                        <div key={key}>
                          <dt>{serviceDetailLabel(key)}</dt>
                          <dd>{displayValue}</dd>
                        </div>
                      );
                    })}
                  </dl>
                </section>
              )}

              {record.kind !== 'service' && (
                <section className="detail-card detail-card--block">
                  <h2 className="detail-card__title">Description</h2>
                  <p className="detail-copy">{record.description}</p>
                </section>
              )}

              <section className="detail-card detail-card--block">
                <div className="detail-card__head">
                  <h2 className="detail-card__title">
                    Attachments{" "}
                    <span className="detail-badge">{attachmentTotal}</span>
                  </h2>
                  {attachmentTotal > 0 && (
                    <button
                      type="button"
                      className="detail-link"
                      onClick={() => setTab("attachments")}
                    >
                      View all
                    </button>
                  )}
                </div>

                <AttachmentList
                  ticketNumber={record.id}
                  limit={3}
                  emptyLabel="No files were attached."
                  onCount={setListedCount}
                />
              </section>
            </div>
          )}

          {tab === "updates" && (
            <div
              className="detail-panel"
              role="tabpanel"
              id="panel-updates"
              aria-labelledby="tab-updates"
            >
              <section className="detail-card detail-card--block">
                <h2 className="detail-card__title">History</h2>
                <ol className="detail-timeline">
                  {history.map((update, index) => (
                    <li
                      key={`${update.at}-${update.label}-${index}`}
                      className="detail-timeline__item"
                    >
                      <span
                        className="detail-timeline__dot"
                        aria-hidden="true"
                      />
                      <div className="detail-timeline__content">
                        <div className="detail-timeline__top">
                          <strong>{update.label}</strong>
                          <time dateTime={update.at}>
                            {formatDateTime(update.at)}
                          </time>
                        </div>
                        {update.note && <p>{update.note}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          )}

          {tab === "attachments" && (
            <div
              className="detail-panel"
              role="tabpanel"
              id="panel-attachments"
              aria-labelledby="tab-attachments"
            >
              <section className="detail-card detail-card--block">
                <div className="detail-card__head">
                  <h2 className="detail-card__title">
                    Attachments{" "}
                    <span className="detail-badge">{attachmentTotal}</span>
                  </h2>
                  <button type="button" className="detail-link">
                    <Paperclip size={13} aria-hidden="true" />
                    Add attachment
                  </button>
                </div>

                <AttachmentList
                  ticketNumber={record.id}
                  emptyLabel="No files were attached to this request."
                  onCount={setListedCount}
                />
              </section>
            </div>
          )}

          <form className="detail-composer" onSubmit={handleSend}>
            <label className="sr-only" htmlFor="detail-message">
              Add an update or message
            </label>
            <input
              id="detail-message"
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Add an update or message…"
            />
            <button
              type="submit"
              className="detail-composer__send"
              aria-label="Send message"
              disabled={!draft.trim()}
            >
              <Send size={15} aria-hidden="true" />
            </button>
          </form>
        </article>
      </div>
      <BottomNav />
    </div>
  );
}

export default RequestDetail;
