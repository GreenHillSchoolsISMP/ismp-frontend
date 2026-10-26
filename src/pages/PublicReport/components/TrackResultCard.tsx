import { Check, Clock, Pause } from 'lucide-react';
import type { PublicReportTicket } from '../../../api/publicReport';
import { formatTrackDate } from '../datetime';
import {
  TRACK_STAGES,
  canonicalStatus,
  stageOf,
  type TrackStatus,
} from '../tracking';

interface TrackResultCardProps {
  ticket: PublicReportTicket;
}

const BADGE_CLASS: Record<TrackStatus, string> = {
  Reported: 'pr-badge-new',
  'In progress': 'pr-badge-prog',
  'On hold': 'pr-badge-hold',
  Resolved: 'pr-badge-done',
};

/** A cell of the summary grid, skipped altogether when there is nothing to show. */
function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

/**
 * One report as the person who sent it sees it: how far it has got, who is
 * handling it and the updates meant for them. Internal notes, phone numbers
 * and email addresses never reach this card.
 */
export function TrackResultCard({ ticket }: TrackResultCardProps) {
  const status = canonicalStatus(ticket.status);
  const stage = stageOf(status);
  const reported = formatTrackDate(ticket.times[0]);

  return (
    <article className="pr-result" aria-label="Report progress">
      <div className="pr-result-top">
        <div>
          <small>{ticket.ticketNumber}</small>
          <h3>{ticket.title}</h3>
        </div>
        <span className={`pr-badge-s ${BADGE_CLASS[status]}`}>{status}</span>
      </div>

      <div className="pr-tracker">
        {TRACK_STAGES.map((name, index) => {
          const state =
            index < stage || (index === stage && stage === 3)
              ? 'done'
              : index === stage
                ? 'now'
                : 'wait';
          const Icon = state === 'done' ? Check : index === 2 ? Pause : Clock;
          const when = formatTrackDate(ticket.times[index]);

          return (
            <div
              key={name}
              className={`pr-st pr-st-${state}`}
              aria-current={state === 'now' ? 'step' : undefined}
            >
              <span className="pr-c">
                {state === 'wait' ? null : (
                  <Icon className="pr-ico" aria-hidden="true" />
                )}
              </span>
              {name}
              {when ? (
                <small>
                  <time dateTime={ticket.times[index] ?? undefined}>{when}</time>
                </small>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="pr-kv">
        <Fact label="Category" value={ticket.category || '—'} />
        <Fact label="Campus" value={ticket.campus || '—'} />
        <Fact label="Reported" value={reported ?? '—'} />
        <Fact label="Handled by" value={ticket.officer || 'Not yet assigned'} />
      </div>

      <h3 className="pr-result-h">Updates</h3>
      {ticket.updates.length === 0 ? (
        <p className="pr-muted">No public updates yet.</p>
      ) : (
        <ul className="pr-updates">
          {ticket.updates.map((update) => (
            <li key={`${update.at}-${update.message}`}>
              {update.message}
              <small>
                <time dateTime={update.at}>{formatTrackDate(update.at)}</time>
              </small>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
