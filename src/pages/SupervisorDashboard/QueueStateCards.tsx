import { useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Inbox,
} from 'lucide-react';
import type { OfficerQueueState, TicketKind } from '../../api/officer';
import { fetchQueueSummary } from '../../api/queueSummary';
import './QueueStateCards.css';

export type CardKey = 'ALL' | OfficerQueueState;

interface Props {
  kind: TicketKind;
  active: CardKey;
  onSelect: (key: CardKey) => void;
}

export function QueueStateCards({ kind, active, onSelect }: Props) {
  const [counts, setCounts] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setCounts(null);
    fetchQueueSummary(kind, controller.signal)
      .then((summary) => {
        const next: Record<string, number> = { ALL: summary.total };
        for (const row of summary.states) next[row.state] = row.count;
        setCounts(next);
      })
      .catch(() => {
        // Leave the numbers as dashes; the list below still works.
      });
    return () => controller.abort();
  }, [kind]);

  const cards: {
    key: CardKey;
    label: string;
    hint: string;
    tone: 'blue' | 'amber' | 'purple' | 'green' | 'slate';
    Icon: typeof Inbox;
  }[] = [
    {
      key: 'ALL',
      label: kind === 'incident' ? 'All incidents' : 'All requests',
      hint: 'Everything in your view',
      tone: 'blue',
      Icon: ClipboardList,
    },
    { key: 'OPEN', label: 'Open', hint: 'Submitted, not yet picked up', tone: 'amber', Icon: Inbox },
    { key: 'IN_PROGRESS', label: 'In progress', hint: 'Being worked on', tone: 'purple', Icon: Clock3 },
    { key: 'RESOLVED', label: 'Resolved', hint: 'Work finished, awaiting closure', tone: 'green', Icon: CheckCircle2 },
    { key: 'CLOSED', label: 'Completed', hint: 'Confirmed and closed', tone: 'slate', Icon: Archive },
  ];

  return (
    <section className="qs-cards" aria-label="Ticket summary">
      {cards.map(({ key, label, hint, tone, Icon }) => (
        <button
          key={key}
          type="button"
          className={`qs-card qs-card--${tone}${active === key ? ' is-active' : ''}`}
          aria-pressed={active === key}
          onClick={() => onSelect(key)}
        >
          <span className="qs-card__top">
            <span className="qs-card__label">{label}</span>
            <span className="qs-card__icon">
              <Icon size={18} aria-hidden="true" />
            </span>
          </span>
          <strong className="qs-card__count">{counts?.[key] ?? '—'}</strong>
          <small>{hint}</small>
        </button>
      ))}
    </section>
  );
}