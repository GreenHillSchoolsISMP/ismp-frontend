import { TicketKindBadge } from '../../components/TicketKindBadge/TicketKindBadge';
import type { RequestLifecycleAction, ReturnCondition } from '../../api/officer';
import type { ApprovalOffer } from './ReviewWizard';
import { RequestActions, isBorrowed } from './RequestActions';
import { RequestStageBadge } from './RequestStageBadge';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { fetchTicketDetails, type TicketDetailsDto } from '../../api/ticketDetails';
import { toApiError } from '../../api/client';
import { EscalateControl } from '../../components/EscalateControl';
import { CertificateReadyBanner } from '../../components/CertificateReadyBanner';
import { CertificateSignCard } from '../../components/CertificateSignCard';
import { DashboardLayout } from '../../components/DashboardLayout';
import { ToastStack } from '../../components/ToastStack';
import type { Toast } from '../../types';
import type { TicketRoutingSummary } from '../../utils/ticketRouting';
import { formatAnswer, stockLine, type OfficerQueueRow, type OfficerWorkNote } from './officerQueue';
import { statusClass, statusLabel, type OfficerStatus } from './officerStatus';
import { StatusControls } from './StatusControls';
import { WorkNotesPanel } from './WorkNotesPanel';
import { AttachmentList } from '../Requests/components/AttachmentList';
import { TicketWorkOrders } from '../WorkOrders/TicketWorkOrders';

interface TicketWorkPageProps {
  ticket: OfficerQueueRow | null;
  routing: TicketRoutingSummary | null;
  heldByMe: boolean;
  awaitingAcceptance: boolean;
  notes: OfficerWorkNote[];
  notesLoading: boolean;
  notesError?: string;
  toasts: Toast[];
  canAccept: boolean;
  canUpdateStatus: boolean;
  /** A supervisor is viewing: a reopened ticket can be taken or assigned here. */
  supervisorView?: boolean;
  canAddNotes: boolean;
  onBack: () => void;
  onAssignToMe: (ticket: OfficerQueueRow) => void;
  onAccept: (ticket: OfficerQueueRow) => void;
  onUpdate: (
    ticket: OfficerQueueRow,
    status: OfficerStatus,
    message: string
  ) => Promise<string | null>;
  onAddNote: (ticket: OfficerQueueRow, body: string) => Promise<boolean>;
  /** Approve, decline, provide or complete a service request. */
  onStep?: (
    ticket: OfficerQueueRow,
    action: RequestLifecycleAction,
    text: string,
    extra?: ApprovalOffer & { condition?: ReturnCondition }
  ) => Promise<string | null>;
  /** True while a step is being sent. */
  stepping?: boolean;
  /** May this person take the next step of the request? */
  canStep?: boolean;
  /** The request was resolved or completed just now, so offer the certificate. */
  certificateReady?: boolean;
  /** Hides the "certificate is ready" banner. */
  onDismissCertificate?: () => void;
}

type SideTab = 'notes' | 'history';

const formatDate = (value: string | null | undefined) => {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
};

const emailWithWrapPoint = (email: string) => {
  const separator = email.indexOf('@');
  if (separator < 0) return email;
  return (
    <>
      {email.slice(0, separator)}
      <wbr />@{email.slice(separator + 1)}
    </>
  );
};

const currentStatusMessage = ({
  ticket,
  heldByMe,
  awaitingAcceptance,
  canAccept,
  canUpdateStatus,
  supervisorView,
}: {
  ticket: OfficerQueueRow;
  heldByMe: boolean;
  awaitingAcceptance: boolean;
  canAccept: boolean;
  canUpdateStatus: boolean;
  supervisorView: boolean;
}) => {
  if (!ticket.assigneeName && ticket.status === 'Reopened') {
    return supervisorView
      ? 'This ticket was reopened. Take it yourself, assign it to an officer, or escalate it.'
      : 'This ticket was reopened. A supervisor will assign it.';
  }
  if (!ticket.assigneeName) {
    return canAccept
      ? 'Nobody is assigned to this ticket yet.'
      : 'This ticket is waiting to be assigned.';
  }
  if (!heldByMe) return `${ticket.assigneeName} is working on this ticket.`;
  if (awaitingAcceptance) {
    return canAccept
      ? 'This ticket is assigned to you and is waiting to be accepted.'
      : 'This ticket is waiting to be accepted.';
  }
  if (!canUpdateStatus) return 'You do not have permission to change the status.';
  return `This ticket is assigned to you and is currently ${ticket.status.toLowerCase()}.`;
};

export const TicketWorkPage = ({
  ticket,
  routing,
  heldByMe,
  awaitingAcceptance,
  notes,
  notesLoading,
  notesError,
  toasts,
  canAccept,
  canUpdateStatus,
  supervisorView = false,
  canAddNotes,
  onBack,
  onAssignToMe,
  onAccept,
  onUpdate,
  onAddNote,
  onStep,
  stepping = false,
  canStep = false,
  certificateReady = false,
  onDismissCertificate,
}: TicketWorkPageProps) => {
  const [details, setDetails] = useState<TicketDetailsDto | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [sideTab, setSideTab] = useState<SideTab>('notes');
  const ticketId = ticket?.id;

  useEffect(() => {
    setDetails(null);
    setDetailsError('');
    if (!ticketId) {
      setDetailsLoading(false);
      return;
    }

    const controller = new AbortController();
    setDetailsLoading(true);
    fetchTicketDetails(ticketId, controller.signal)
      .then(setDetails)
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setDetailsError(toApiError(cause).message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailsLoading(false);
      });
    return () => controller.abort();
  }, [ticketId]);

  if (!ticket) {
    return (
      <DashboardLayout title="Ticket not found">
        <div className="co-page" />
        <div className="gh-card">
          <p className="gh-empty">This ticket is not in your campus department queue.</p>
          <button type="button" className="co-back" onClick={onBack}>
            <ArrowLeft size={16} aria-hidden="true" />
            Back to queue
          </button>
        </div>
        <ToastStack toasts={toasts} />
      </DashboardLayout>
    );
  }

  const assigneeName = ticket.assigneeName;
  const reportedBy = details?.raised_by || ticket.reportedBy;
  const reportedByEmail = details?.raised_by_email;
  const reportedByPhone = details?.raised_by_phone;
  const description = details?.description || ticket.description || '';
  const resolutionSummary = ticket.resolutionSummary || details?.resolution_summary;
  const category =
    [details?.category || ticket.category, details?.subcategory || ticket.subcategory]
      .filter((part): part is string => Boolean(part))
      .filter((part) => !/^\d+$/.test(part.trim()))
      .filter((part) => part.trim().toLowerCase() !== ticket.department.trim().toLowerCase())
      .join(' · ') || 'Not recorded';
  const dueBy = details?.sla_due_at || ticket.requiredBy || ticket.closureDeadlineAt;
  const history = details?.history ?? [];
  const canEscalate = Boolean(ticket.priority) && ticket.status !== 'Resolved' && !ticket.closed;

  return (
    <DashboardLayout title="Ticket details">
      <div className="co-page" />
      {certificateReady && (
        <CertificateReadyBanner
          ticketNumber={ticket.id}
          onDismiss={onDismissCertificate}
        />
      )}
      <div className="gh-section-head">
        <div className="co-title-row">
          <h2>Ticket details</h2>
          <TicketKindBadge kind={ticket.kind} long />
        </div>
        <button type="button" className="co-back" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to queue
        </button>
      </div>

      <div
        className={`co-ticket-page${ticket.kind === 'service' ? ' co-ticket-page--service' : ''}`}
        data-testid="officer-ticket-page"
      >
        <div className="co-ticket-main">
          <section
            className="gh-card co-ticket-card"
            aria-label={ticket.kind === 'service' ? 'Request details' : 'Incident details'}
            data-testid="incident-details-card"
          >
            <h3 className="co-ticket-card-title">
              {ticket.kind === 'service' ? 'Request details' : 'Incident details'}
            </h3>
            <div className="co-ticket-heading">
              <span className="gh-modal-eyebrow">Ticket</span>
              <span className="co-ticket-number">{ticket.id}</span>
            </div>
            <p className="co-ticket-title">
              <span className="co-ticket-title-label">
                {ticket.kind === 'service' ? 'Request title' : 'Incident title'}
              </span>
              <span className="co-ticket-title-text">{ticket.title}</span>
            </p>

            <dl className="co-ticket-summary-grid">
              <div>
                <dt>Priority</dt>
                <dd>
                  {ticket.priority ? (
                    <span className={`gh-badge ${ticket.priority.toLowerCase()}`}>{ticket.priority}</span>
                  ) : (
                    <span className="gh-muted">Service request</span>
                  )}
                </dd>
              </div>
              {ticket.kind === 'service' && ticket.lifecycle && (
                <div>
                  <dt>Stage</dt>
                  <dd>
                    <RequestStageBadge stage={ticket.lifecycle} />
                  </dd>
                </div>
              )}
              <div className="co-ticket-status-tile">
                <dt>Current status</dt>
                <dd>
                  <span className={statusClass(ticket.status)} data-testid="ticket-status">
                    {statusLabel(ticket.status, ticket.closed, ticket.kind)}
                  </span>
                </dd>
              </div>
              <div><dt>Department</dt><dd>{ticket.department}</dd></div>
              <div><dt>Campus</dt><dd>{ticket.campus}</dd></div>
              {ticket.school ? (
                <div><dt>School</dt><dd data-testid="ticket-school">{ticket.school}</dd></div>
              ) : null}
              <div className="co-ticket-resolver">
                <dt>Assigned or suggested resolver</dt>
                <dd data-testid={`ticket-resolver-${ticket.id}`}>
                  {routing?.resolverName || assigneeName || 'No eligible resolver'}
                  {routing?.resolverName && (
                    <span className={`co-routing-state ${routing.state.toLowerCase()}`}>{routing.state}</span>
                  )}
                </dd>
              </div>
            </dl>

            <dl className="co-ticket-fields">
              <div className="co-ticket-description">
                <dt>Description</dt>
                <dd>{description || 'No description was given.'}</dd>
              </div>
              <div><dt>{ticket.kind === 'service' ? 'Requested on' : 'Reported on'}</dt><dd>{formatDate(details?.created_at || ticket.createdAt)}</dd></div>
              <div><dt>Due by</dt><dd>{formatDate(dueBy)}</dd></div>
              {details?.accepted_at && <div><dt>Picked up</dt><dd>{formatDate(details.accepted_at)}</dd></div>}
              {details?.resolved_at && <div><dt>Resolved</dt><dd>{formatDate(details.resolved_at)}</dd></div>}
              {details?.closed_at && <div><dt>Closed</dt><dd>{formatDate(details.closed_at)}</dd></div>}
              <div><dt>Category</dt><dd>{category}</dd></div>
              {ticket.kind !== 'service' && (
                <div><dt>Location</dt><dd>{details?.location || ticket.location || 'Not recorded'}</dd></div>
              )}
              <div className="co-ticket-reporter">
                <dt>{ticket.kind === 'service' ? 'Requested by' : 'Reported by'}</dt>
                <dd>
                  <span>{reportedBy}</span>
                  {reportedByEmail && (
                    <a href={`mailto:${reportedByEmail}`} className="co-ticket-email">
                      {emailWithWrapPoint(reportedByEmail)}
                    </a>
                  )}
                  {reportedByPhone && <a href={`tel:${reportedByPhone}`}>{reportedByPhone}</a>}
                  {details?.source.toLowerCase() === 'public form' && (
                    <span className="td-chip">Public form</span>
                  )}
                </dd>
              </div>
              <div className="co-ticket-routing-reason">
                <dt>Routing reason</dt>
                <dd data-testid={`ticket-routing-reason-${ticket.id}`}>
                  {routing?.reason ?? 'No eligible resolver is available for this ticket.'}
                </dd>
              </div>
            </dl>

            {ticket.kind === 'service' && ticket.details.length > 0 && (
              <section className="co-asked" aria-label="What was asked" data-testid="request-answers">
                <h4>What was asked</h4>
                <dl>
                  {ticket.details.map((detail) => (
                    <div key={detail.key}>
                      <dt>{detail.label}</dt>
                      <dd>{formatAnswer(detail)}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {ticket.lifecycle === 'declined' && (
              <section className="co-declined" aria-label="Why it was declined" data-testid="decline-reason">
                <h4>Why it was declined</h4>
                <p>{ticket.declineReason || 'No reason was recorded.'}</p>
              </section>
            )}

            {resolutionSummary && (
              <section className="co-resolution" aria-label="Resolution summary">
                <h4>How this was resolved</h4>
                <p data-testid="resolution-summary">{resolutionSummary}</p>
              </section>
            )}

            <section className="co-ticket-attachments att-scope" aria-label="Attachments">
              <h4>Attachments</h4>
              <AttachmentList
                ticketNumber={ticket.id}
                emptyLabel="No files were attached to this ticket."
              />
            </section>
          </section>
        </div>

        <aside className="co-ticket-side" aria-label="Status, notes and history">
          <CertificateSignCard ticketNumber={ticket.id} />

          <section className="gh-card co-ticket-card co-ticket-status" aria-label="Status" data-testid="ticket-status-card">
            <h3 className="co-ticket-card-title">Current Status</h3>
            <p className="co-ticket-status-message">{currentStatusMessage({
              ticket,
              heldByMe,
              awaitingAcceptance,
              canAccept,
              canUpdateStatus,
              supervisorView,
            })}</p>
            {detailsError && (
              <p className="td-note td-note--error" role="alert">
                Could not load some ticket details: {detailsError}
              </p>
            )}
            <StatusControls
              key={`${ticket.id}-${ticket.status}-${ticket.assigneeId ?? ''}-${awaitingAcceptance}`}
              ticketId={ticket.id}
              status={ticket.status}
              assigneeName={assigneeName}
              heldByMe={heldByMe}
              awaitingAcceptance={awaitingAcceptance}
              canAccept={canAccept}
              canUpdateStatus={canUpdateStatus}
              hideMessages
              supervisorView={supervisorView}
              onAssignToMe={() => onAssignToMe(ticket)}
              onAccept={() => onAccept(ticket)}
              onUpdate={(status, message) => onUpdate(ticket, status, message)}
            />
            {ticket.kind === 'service' && ticket.lifecycle && onStep && (
              <section className="co-steps" aria-label="Request steps" data-testid="request-steps">
                <h4>Request steps</h4>
                <ol className="co-steps__list">
                  <li className={ticket.approvedAt ? 'is-done' : ''}>
                    Approved{ticket.approvedAt ? ` · ${formatDate(ticket.approvedAt)}` : ''}
                  </li>
                  {(ticket.providedAt || ticket.allocation || isBorrowed(ticket)) && (
                  <li className={ticket.providedAt ? 'is-done' : ''}>
                      Provided{ticket.providedAt ? ` · ${formatDate(ticket.providedAt)}` : ''}
                  </li>
                  )}
                  <li className={ticket.lifecycle === 'completed' ? 'is-done' : ''}>
                    Completed
                    {ticket.lifecycle === 'completed' && (details?.resolved_at || details?.closed_at)
                      ? ` · ${formatDate((details.resolved_at || details.closed_at) as string)}`
                      : ''}
                  </li>
                </ol>
                {ticket.allocation && (
                  <p
                    className={`co-steps__stock${ticket.allocation.over_capacity ? ' is-over' : ''}`}
                    data-testid="request-stock"
                  >
                    {stockLine(ticket.allocation)}{' '}
                    <Link className="co-steps__link" to={`/resources/${ticket.allocation.resource_id}`}>
                      View resource &rarr;
                    </Link>
                  </p>
                )}
                <RequestActions
                  key={`${ticket.id}-${ticket.lifecycle}`}
                  ticket={ticket}
                  busy={stepping}
                  enabled={canStep}
                  onAct={(action, text, extra) => onStep(ticket, action, text, extra)}
                />
                {(ticket.lifecycle === 'pending' || ticket.lifecycle === 'approved') &&
                  !ticket.acceptedAt && (
                    <p className="co-steps__hint">
                      Accept this request first, then you can approve or decline it.
                    </p>
                  )}
              </section>
            )}
            <TicketWorkOrders
              key={ticket.id}
              ticket={{ id: ticket.id, title: ticket.title, location: ticket.location, department: ticket.department, departmentId: ticket.departmentId, campus: ticket.campus, campusId: ticket.campusId }}
            />
            {canEscalate && (
              <div className="co-ticket-status-escalate">
                <EscalateControl
                  key={ticket.id}
                  ticketNumber={ticket.id}
                  buttonClassName="gh-btn-outline co-escalate-button"
                />
              </div>
            )}
          </section>

          <section className="gh-card co-ticket-card co-ticket-tabs" aria-label="Notes and history" data-testid="ticket-tabs-card">
            <div className="co-ticket-tabbar" role="tablist" aria-label="Notes and history">
              <button
                type="button"
                role="tab"
                id="ticket-tab-notes"
                aria-selected={sideTab === 'notes'}
                aria-controls="ticket-panel-notes"
                className="co-ticket-tab"
                onClick={() => setSideTab('notes')}
              >
                Notes
              </button>
              <button
                type="button"
                role="tab"
                id="ticket-tab-history"
                aria-selected={sideTab === 'history'}
                aria-controls="ticket-panel-history"
                className="co-ticket-tab"
                onClick={() => setSideTab('history')}
              >
                History
              </button>
            </div>

            <div
              role="tabpanel"
              id="ticket-panel-notes"
              aria-labelledby="ticket-tab-notes"
              hidden={sideTab !== 'notes'}
            >
              <WorkNotesPanel
                ticketId={ticket.id}
                notes={notes}
                canAdd={canAddNotes}
                loading={notesLoading}
                error={notesError}
                onAdd={(body) => onAddNote(ticket, body)}
              />
            </div>

            <div
              role="tabpanel"
              id="ticket-panel-history"
              aria-labelledby="ticket-tab-history"
              className="co-ticket-history"
              data-testid="ticket-history-card"
              hidden={sideTab !== 'history'}
            >
              {detailsLoading && !details && <p className="td-note" role="status">Loading the ticket history…</p>}
              {detailsError && <p className="td-note td-note--error">Could not load the ticket history: {detailsError}</p>}
              {!detailsLoading && !detailsError && details && (
                history.length === 0 ? (
                  <p className="td-note">Nothing has been done to this ticket yet.</p>
                ) : (
                  <ol className="co-ticket-history-list">
                    {history.map((event, index) => (
                      <li key={`${event.at}-${index}`}>
                        <span className="td-dot" aria-hidden="true" />
                        <div>
                          <p>
                            <strong>{event.label}</strong>
                            {event.change ? <span className="td-change"> · {event.change}</span> : null}
                          </p>
                          <p className="td-meta">
                            {event.by}{event.role ? ` (${event.role})` : ''} · {formatDate(event.at)}
                          </p>
                          {event.reason && <p className="td-reason">“{event.reason}”</p>}
                        </div>
                      </li>
                    ))}
                  </ol>
                )
              )}
            </div>
          </section>
        </aside>
      </div>
      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );
};
