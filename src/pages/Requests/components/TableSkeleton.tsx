interface TableSkeletonProps {
  rows?: number;
}

/** Placeholder rows shown while the first page is loading. */
export function TableSkeleton({ rows = 6 }: TableSkeletonProps) {
  return (
    <div className="skeleton-wrap" role="status" aria-live="polite">
      <span className="sr-only">Loading your requests…</span>
      <table className="ticket-table ticket-table--skeleton" aria-hidden="true">
        <thead>
          <tr>
            <th scope="col">ID</th>
            <th scope="col">Title</th>
            <th scope="col">Status</th>
            <th scope="col">Requested</th>
            <th scope="col">Assignee</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, index) => (
            <tr key={index}>
              <td>
                <span className="skeleton-bar skeleton-bar--id" />
              </td>
              <td>
                <span className="skeleton-bar skeleton-bar--title" />
                <span className="skeleton-bar skeleton-bar--sub" />
              </td>
              <td>
                <span className="skeleton-bar skeleton-bar--pill" />
              </td>
              <td>
                <span className="skeleton-bar skeleton-bar--date" />
              </td>
              <td>
                <span className="skeleton-bar skeleton-bar--assignee" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
