import React, { useMemo, useState } from 'react';
import { useTransientMessage } from '../../hooks/useTransientMessage';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, ClipboardList, Download, Flame, Hammer, Plus } from 'lucide-react';
import { PageBanner } from '../../components/PageBanner';
import { PageBackButton } from '../../components/PageBackButton';
import { StatCard } from '../../components/StatCard/StatCard';
import { StatGrid } from '../../components/StatGrid/StatGrid';
import { useOptionalUser } from '../../context/UserContext';
import { dashboardPathForRole } from '../../api/sso';
import { useCampuses, useDepartments } from '../../hooks/useCatalogue';
import {
  PRIORITIES,
  completeWorkOrder,
  createWorkOrder,
  fetchWorkOrders,
  startWorkOrder,
  updateWorkOrder,
  type WorkOrder,
  type WorkOrderPriority,
  type WorkOrderStatus,
} from '../../api/workOrders';
import { downloadText } from '../TeamWorkload/workloadFormat';
import { CompleteWorkDialog, NewWorkOrderDialog, StartWorkDialog } from './WorkOrderDialogs';
import { EditWorkOrderDialog, WorkOrderDetailDialog } from './WorkOrderDetailDialogs';
import { buildWorkOrdersCsv, formatDue } from './workOrderFormat';
import '../Bookings/Bookings.css';
import '../Issuance/Issuance.css';

const COLUMNS: { status: WorkOrderStatus; title: string; empty: string }[] = [
  { status: 'OPEN', title: 'Open', empty: 'Nothing waiting.' },
  { status: 'IN_PROGRESS', title: 'In progress', empty: 'Nothing being worked on.' },
  { status: 'COMPLETED', title: 'Completed', empty: 'Nothing finished lately.' },
];

/**
 * Work orders: maintenance and facilities work to assign, do and close. The
 * server orders each column, most urgent first; this page draws it.
 */
export const WorkOrders: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useOptionalUser();
  const role = user?.profile.role ?? '';

  const [search, setSearch] = useState('');
  const [campus, setCampus] = useState('');
  const [priority, setPriority] = useState<WorkOrderPriority | ''>('');
  const [mine, setMine] = useState(false);
  const [creating, setCreating] = useState(false);
  const [starting, setStarting] = useState<WorkOrder | null>(null);
  const [finishing, setFinishing] = useState<WorkOrder | null>(null);
  const [viewing, setViewing] = useState<WorkOrder | null>(null);
  const [editing, setEditing] = useState<WorkOrder | null>(null);
  const [notice, setNotice] = useTransientMessage();

  const filters = useMemo(() => ({ search, campus, priority, mine }), [search, campus, priority, mine]);
  const query = useQuery({
    queryKey: ['work-orders', filters],
    queryFn: ({ signal }) => fetchWorkOrders(filters, signal),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const data = query.data;
  const orders = useMemo(() => data?.results ?? [], [data]);
  const summary = data?.summary;

  const { options: campusOptions } = useCampuses({ allowFallback: false });
  const { departments } = useDepartments({ allowFallback: false });
  const profile = user?.profile;
  const ownDepartment = departments.find((item) => item.name === profile?.department)?.id;
  const ownCampus = campusOptions.find((option) => option.label === profile?.campus)?.value;
  const wholeSchool = role === 'Administrator';
  const departmentChoices = departments
    .filter((item) => wholeSchool || String(item.id) === String(ownDepartment))
    .map((item) => ({ value: String(item.id), label: item.name }));
  const campusChoices = campusOptions
    .filter((option) => wholeSchool || role === 'Department Head' || String(option.value) === String(ownCampus))
    .map((option) => ({ value: String(option.value), label: option.label }));

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['work-orders'] });
    await queryClient.invalidateQueries({ queryKey: ['work-order'] });
  };

  const exportBoard = () => {
    downloadText(`work-orders-${new Date().toISOString().slice(0, 10)}.csv`, buildWorkOrdersCsv(orders));
  };

  const card = (order: WorkOrder) => (
    <li key={order.id} className={`wo-card${order.overdue ? ' is-overdue' : ''}`} data-testid={`order-${order.id}`}>
      <div className="wo-card__top">
        <span>{order.code}</span>
        <span className={`op-pill op-pill--${order.priority}`}>{order.priority_label}</span>
      </div>
      <h3>
        <button type="button" className="op-linkish" onClick={() => setViewing(order)} data-testid={`open-${order.id}`}>
          {order.title}
        </button>
      </h3>
      <p>
        {[order.location, order.campus].filter(Boolean).join(' · ')}
        {order.ticket_number ? ` · ${order.ticket_number}` : ''}
      </p>
      <p>{order.assignee ? `Assigned to ${order.assignee}` : 'Not assigned yet'}</p>
      {order.status === 'COMPLETED' && order.completion_note && <p>{order.completion_note}</p>}
      <div className="wo-card__foot">
        <span className={order.overdue ? 'wo-late' : 'bk-muted'}>
          {order.status === 'COMPLETED'
            ? `Done ${order.completed_at ? new Date(order.completed_at).toLocaleDateString() : ''}`
            : `${order.overdue ? 'Overdue · ' : 'Due '}${formatDue(order.due_date)}`}
        </span>
        {order.status === 'OPEN' && (
          <button type="button" className="bk-btn" onClick={() => setStarting(order)} data-testid={`start-${order.id}`}>
            Start work
          </button>
        )}
        {order.status === 'IN_PROGRESS' && (
          <button type="button" className="bk-btn" onClick={() => setFinishing(order)} data-testid={`complete-${order.id}`}>
            Mark complete
          </button>
        )}
      </div>
    </li>
  );

  return (
    <main className="admin-main-content admin-sla-page op-page">
      <PageBanner
        title="Work orders"
        subtitle="Assign, track and close maintenance and facilities work across campuses."
      />
      <PageBackButton onClick={() => navigate(dashboardPathForRole(role))} />

      <section aria-label="Summary">
        <StatGrid className="op-summary">
          <StatCard label="Open" value={summary?.open ?? 0} subtitle="Waiting to be started" icon={ClipboardList} tone="blue" testId="wo-stat-open" />
        <StatCard label="In progress" value={summary?.in_progress ?? 0} subtitle="Being worked on" icon={Hammer} tone="purple" testId="wo-stat-progress" />
        <StatCard label="Urgent or high" value={summary?.urgent ?? 0} subtitle="Still to be done" icon={Flame} tone="rose" testId="wo-stat-urgent" />
        <StatCard label="Completed" value={summary?.completed ?? 0} subtitle="Finished in the last 30 days" icon={CheckCircle2} tone="green" testId="wo-stat-done" />
        </StatGrid>
      </section>

      <div className="op-filters">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search title, place or person"
          aria-label="Search work orders"
        />
        <select value={campus} onChange={(event) => setCampus(event.target.value)} aria-label="Campus">
          <option value="">All campuses</option>
          {campusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select value={priority} onChange={(event) => setPriority(event.target.value as WorkOrderPriority | '')} aria-label="Priority">
          <option value="">All priorities</option>
          {PRIORITIES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
        <label className="op-check">
          <input type="checkbox" checked={mine} onChange={(event) => setMine(event.target.checked)} />
          Assigned to me
        </label>
        <span className="op-spacer" />
        {(summary?.overdue ?? 0) > 0 && (
          <span className="op-pill op-pill--overdue">
            <AlertTriangle size={12} aria-hidden="true" /> {summary?.overdue} overdue
          </span>
        )}
        <button type="button" className="bk-btn" onClick={exportBoard} disabled={orders.length === 0}>
          <Download size={15} aria-hidden="true" /> Export
        </button>
        {data?.scope.can_create && (
          <button type="button" className="bk-btn bk-btn--primary" onClick={() => setCreating(true)}>
            <Plus size={15} aria-hidden="true" /> New work order
          </button>
        )}
      </div>

      {notice && (
        <p className="bk-saved" role="status">
          {notice}
        </p>
      )}

      {query.isLoading ? (
        <p className="bk-muted" role="status">
          Loading the work orders…
        </p>
      ) : query.isError && !data ? (
        <p className="bk-error" role="alert">
          We couldn&apos;t load the work orders.{' '}
          <button type="button" className="bk-link" onClick={() => query.refetch()}>
            Try again
          </button>
        </p>
      ) : (
        <div className="wo-board">
          {COLUMNS.map((column) => {
            const items = orders.filter((order) => order.status === column.status);
            return (
              <section key={column.status} className="wo-column" aria-label={column.title} data-testid={`column-${column.status}`}>
                <h2>
                  {column.title} <span className="wo-count">{items.length}</span>
                </h2>
                {items.length === 0 ? <p className="bk-muted">{column.empty}</p> : <ul className="wo-list">{items.map(card)}</ul>}
              </section>
            );
          })}
        </div>
      )}

      {creating && (
        <NewWorkOrderDialog
          departments={departmentChoices}
          campuses={campusChoices}
          defaultDepartment={ownDepartment ? String(ownDepartment) : ''}
          defaultCampus={!wholeSchool && role !== 'Department Head' && ownCampus ? String(ownCampus) : ''}
          onClose={() => setCreating(false)}
          onSave={async (payload) => {
            const made = await createWorkOrder(payload);
            await refresh();
            setCreating(false);
            setNotice(`${made.code} was raised: ${made.title}.`);
          }}
        />
      )}
      {starting && (
        <StartWorkDialog
          order={starting}
          onClose={() => setStarting(null)}
          onStart={async (fields) => {
            const made = await startWorkOrder(starting.id, fields);
            await refresh();
            setStarting(null);
            setNotice(`${made.code} has started${made.assignee ? ` with ${made.assignee}` : ''}.`);
          }}
        />
      )}
      {viewing && (
        <WorkOrderDetailDialog
          order={viewing}
          onClose={() => setViewing(null)}
          onEdit={(order) => {
            setViewing(null);
            setEditing(order);
          }}
        />
      )}
      {editing && (
        <EditWorkOrderDialog
          order={editing}
          onClose={() => setEditing(null)}
          onSave={async (payload) => {
            const made = await updateWorkOrder(editing.id, payload);
            await refresh();
            setEditing(null);
            setNotice(`${made.code} was updated.`);
          }}
        />
      )}
      {finishing && (
        <CompleteWorkDialog
          order={finishing}
          onClose={() => setFinishing(null)}
          onComplete={async (note) => {
            const made = await completeWorkOrder(finishing.id, note);
            await refresh();
            setFinishing(null);
            setNotice(`${made.code} was completed.`);
          }}
        />
      )}
    </main>
  );
};

export default WorkOrders;
