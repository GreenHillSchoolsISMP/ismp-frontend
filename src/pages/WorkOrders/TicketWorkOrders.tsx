import { useCallback, useEffect, useState } from 'react';
import { useTransientMessage } from '../../hooks/useTransientMessage';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useOptionalUser } from '../../context/UserContext';
import { RESOURCE_PAGE_ROLES } from '../../utils/roleAccess';
import { createWorkOrder, fetchWorkOrders, type WorkOrder } from '../../api/workOrders';
import { NewWorkOrderDialog } from './WorkOrderDialogs';
import '../Bookings/Bookings.css';
import '../Issuance/Issuance.css';

interface Props {
  ticket: {
    id: string;
    title: string;
    location: string;
    department: string;
    departmentId: number | null;
    campus: string;
    campusId: number | null;
  };
}

/**
 * The work orders raised from a ticket, and a way to raise one. The ticket's own
 * department and campus are the only ones offered, so the work stays with it.
 */
export function TicketWorkOrders({ ticket }: Props) {
  const user = useOptionalUser();
  const allowed = RESOURCE_PAGE_ROLES.includes(user?.profile.role ?? '');
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useTransientMessage();
  const [orders, setOrders] = useState<WorkOrder[]>([]);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const board = await fetchWorkOrders({ ticket: ticket.id }, signal);
        setOrders(board.results ?? []);
      } catch {
        // The list is a convenience; the page works without it.
      }
    },
    [ticket.id]
  );
  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [allowed, load]);

  if (!allowed) return null;
  const ready = ticket.departmentId !== null && ticket.campusId !== null;

  return (
    <section className="co-steps" aria-label="Work orders" data-testid="ticket-work-orders">
      <h4>Work orders</h4>
      {orders.length === 0 ? (
        <p className="co-steps__hint">No work has been raised from this ticket.</p>
      ) : (
        <ul className="wo-list">
          {orders.map((order) => (
            <li key={order.id} data-testid={`linked-order-${order.id}`}>
              <strong>{order.code}</strong> {order.title}{' '}
              <span className={`op-pill op-pill--${order.status}`}>{order.status_label}</span>
              {order.assignee && <small> · {order.assignee}</small>}
            </li>
          ))}
        </ul>
      )}
      {notice && (
        <p className="bk-saved" role="status">
          {notice} <Link to="/work-orders">Open the board</Link>
        </p>
      )}
      <button
        type="button"
        className="bk-btn"
        onClick={() => setCreating(true)}
        disabled={!ready}
        data-testid="create-work-order"
      >
        <Plus size={15} aria-hidden="true" /> Create work order
      </button>
      {creating &&
        ready &&
        createPortal(
        <NewWorkOrderDialog
          departments={[{ value: String(ticket.departmentId), label: ticket.department }]}
          campuses={[{ value: String(ticket.campusId), label: ticket.campus }]}
          defaultDepartment={String(ticket.departmentId)}
          defaultCampus={String(ticket.campusId)}
          from={{ title: ticket.title, location: ticket.location, ticket_number: ticket.id }}
          onClose={() => setCreating(false)}
          onSave={async (payload) => {
            const made = await createWorkOrder(payload);
            await load();
            setCreating(false);
            setNotice(`${made.code} was raised.`);
          }}
        />,
        document.body
      )}
    </section>
  );
}
