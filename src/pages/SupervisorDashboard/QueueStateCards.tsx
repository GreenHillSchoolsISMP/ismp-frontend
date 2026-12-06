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
import { StatCard } from '../../components/StatCard/StatCard';
import { StatGrid } from '../../components/StatGrid/StatGrid';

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
    <StatGrid className="qs-cards" label="Ticket summary">
      {cards.map(({ key, label, hint, tone, Icon }) => (
        <StatCard
          key={key}
          label={label}
          value={counts?.[key] ?? '—'}
          subtitle={hint}
          tone={tone}
          icon={Icon}
          selected={active === key}
          onClick={() => onSelect(key)}
          testId={`queue-card-${key.toLowerCase().replace(/_/g, '-')}`}
        />
      ))}
    </StatGrid>
  );
}