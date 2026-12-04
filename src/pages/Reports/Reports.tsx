import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronDown, ClipboardList, Download, FileText, Gauge, Timer, CheckCircle2 } from 'lucide-react';
import { PageBanner } from '../../components/PageBanner';
import { StatCard } from '../../components/StatCard/StatCard';
import { StatGrid } from '../../components/StatGrid/StatGrid';
import { useCampuses, useDepartments } from '../../hooks/useCatalogue';
import { fetchOperationsReport } from '../../api/operationsReport';
import { downloadText } from '../TeamWorkload/workloadFormat';
import { scopeLabel } from '../Overview/overviewFormat';
import { DEFINITIONS, barShare, buildReportCsv, formatResponse, reportFileName } from './reportsFormat';
import '../Bookings/Bookings.css';
import '../Issuance/Issuance.css';
import './Reports.css';

/**
 * Reports and analytics: how a department's service operation performed in a
 * month. The server counts it; this page draws it, and exports the same numbers
 * as a CSV file or, through the browser's print dialog, as a PDF.
 */
export default function Reports() {
  const [month, setMonth] = useState('');
  const [department, setDepartment] = useState('');
  const [campus, setCampus] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const filters = useMemo(() => ({ month, department, campus }), [month, department, campus]);
  const query = useQuery({
    queryKey: ['operations-report', filters],
    queryFn: ({ signal }) => fetchOperationsReport(filters, signal),
    placeholderData: keepPreviousData,
  });
  const report = query.data;
  const { departments } = useDepartments({ allowFallback: false });
  const { options: campusOptions } = useCampuses({ allowFallback: false });

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [menuOpen]);

  const loading = query.isLoading;
  const cards = report?.cards;
  const tallest = Math.max(0, ...(report?.volume.months ?? []).map((item) => item.count));
  const text = (value: string | number | null | undefined, empty = '—') =>
    loading ? '…' : value === null || value === undefined ? empty : value;

  const exportCsv = () => {
    if (!report) return;
    downloadText(reportFileName(report, 'csv'), buildReportCsv(report));
    setMenuOpen(false);
  };
  const exportPdf = () => {
    setMenuOpen(false);
    window.print();
  };

  return (
    <main className="admin-main-content admin-sla-page op-page rp-page">
      <PageBanner
        title="Reports & analytics"
        subtitle="Understand demand, utilisation, fulfilment performance and maintenance trends."
      />

      <h2 className="rp-print-title">
        Reports &amp; analytics · {report ? `${scopeLabel(report.scope)} · ${report.period.label}` : ''}
      </h2>

      <div className="op-filters rp-actions">
        <span className="rp-eyebrow">Performance &amp; accountability</span>
        <span className="op-spacer" />
        {report?.scope.can_pick_department && (
          <select value={department} onChange={(event) => setDepartment(event.target.value)} aria-label="Department">
            <option value="">All departments</option>
            {departments.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        )}
        {report?.scope.can_pick_campus && (
          <select value={campus} onChange={(event) => setCampus(event.target.value)} aria-label="Campus">
            <option value="">All campuses</option>
            {campusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        )}
        <select
          value={report?.period.month ?? month}
          onChange={(event) => setMonth(event.target.value)}
          aria-label="Report month"
          disabled={!report}
        >
          {(report?.period.options ?? []).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <div className="rp-export" ref={menuRef}>
          <button
            type="button"
            className="bk-btn bk-btn--primary"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            disabled={!report}
          >
            <Download size={15} aria-hidden="true" /> Export report <ChevronDown size={14} aria-hidden="true" />
          </button>
          {menuOpen && (
            <div className="rp-export__menu" role="menu">
              <button type="button" role="menuitem" onClick={exportCsv}>
                <FileText size={14} aria-hidden="true" /> Download CSV
              </button>
              <button type="button" role="menuitem" onClick={exportPdf}>
                <FileText size={14} aria-hidden="true" /> Save as PDF
              </button>
            </div>
          )}
        </div>
      </div>

      {query.isError && !report && (
        <p className="bk-error" role="alert">
          We couldn&apos;t load the report.{' '}
          <button type="button" className="bk-link" onClick={() => query.refetch()}>
            Try again
          </button>
        </p>
      )}

      <section aria-label="Report summary">
        <StatGrid className="op-summary">
          <StatCard
          label="Requests received"
          value={text(cards?.received)}
          subtitle={`${report?.period.label ?? 'This month'} · all categories`}
          icon={ClipboardList}
          tone="blue"
          testId="rp-stat-received"
        />
        <StatCard
          label="Fulfilment rate"
          value={loading ? '…' : cards?.fulfilment.rate == null ? '—' : `${cards.fulfilment.rate}%`}
          subtitle={
            cards && cards.fulfilment.due > 0
              ? `${cards.fulfilment.on_time} of ${cards.fulfilment.due} on time`
              : 'Nothing has reached its needed-by date'
          }
          icon={CheckCircle2}
          tone="green"
          testId="rp-stat-fulfilment"
        />
        <StatCard
          label="Average response"
          value={loading ? '…' : formatResponse(cards?.response.average_hours ?? null)}
          subtitle="From submission to first action"
          icon={Timer}
          tone="purple"
          testId="rp-stat-response"
        />
        <StatCard
          label="Asset utilisation"
          value={loading ? '…' : cards?.utilisation.percent == null ? '—' : `${cards.utilisation.percent}%`}
          subtitle="Across registered resources"
          icon={Gauge}
          tone="amber"
          testId="rp-stat-utilisation"
        />
        </StatGrid>
      </section>

      <div className="rp-grid">
        <section className="op-card rp-volume" aria-label="Monthly request volume">
          <header className="ov-head">
            <div>
              <h2>Monthly request volume</h2>
              <p className="bk-muted">Requests received by month</p>
            </div>
            <span className="bk-muted">{report?.volume.year}</span>
          </header>
          <ol className="rp-bars" data-testid="volume-bars">
            {(report?.volume.months ?? []).map((item) => (
              <li key={item.month} className={item.selected ? 'is-selected' : ''}>
                <strong>{item.count}</strong>
                <span className="rp-bar" style={{ height: `${barShare(item.count, tallest)}%` }} />
                <small>{item.label}</small>
              </li>
            ))}
          </ol>
        </section>

        <section className="op-card rp-campuses" aria-label="Requests by campus">
          <header className="ov-head">
            <div>
              <h2>Requests by campus</h2>
              <p className="bk-muted">{report?.period.label}</p>
            </div>
          </header>
          {report && report.campuses.length === 0 ? (
            <p className="op-empty">No requests were made this month.</p>
          ) : (
            <ul className="rp-campus-list">
              {(report?.campuses ?? []).map((row, index) => (
                <li key={row.campus}>
                  <div>
                    <strong>{row.campus}</strong>
                    <span>
                      {row.count} {row.count === 1 ? 'request' : 'requests'} · {row.percent}%
                    </span>
                  </div>
                  <span className="rp-track">
                    <span className={`rp-fill rp-fill--${index % 2}`} style={{ width: `${row.percent}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          )}
          <dl className="rp-note" aria-label="What the numbers mean">
            {DEFINITIONS.map((item) => (
              <div key={item.term}>
                <dt>{item.term}</dt>
                <dd>{item.meaning}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="op-card rp-categories" aria-label="Service category performance">
          <header className="ov-head">
            <div>
              <h2>Service category performance</h2>
              <p className="bk-muted">Share of requests and fulfilment</p>
            </div>
          </header>
          {report && report.categories.length === 0 ? (
            <p className="op-empty">No requests were made this month.</p>
          ) : (
            <div className="op-scroll">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th className="op-num">Requests</th>
                    <th className="op-num">Fulfilled</th>
                    <th className="op-num">Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {(report?.categories ?? []).map((row) => (
                    <tr key={row.category} data-testid={`category-${row.category}`}>
                      <td>{row.category}</td>
                      <td className="op-num">{row.requests}</td>
                      <td className="op-num">{row.fulfilled}</td>
                      <td className="op-num">
                        <strong>{row.rate}%</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="op-card rp-controls" aria-label="Control indicators">
          <header className="ov-head">
            <div>
              <h2>Control indicators</h2>
              <p className="bk-muted">Items requiring management attention, as they stand now</p>
            </div>
          </header>
          <ul className="rp-control-list">
            {(report?.controls ?? []).map((row) => (
              <li key={row.key}>
                <Link to={row.link}>{row.label}</Link>
                <span className={`rp-count rp-count--${row.tone}`} data-testid={`control-${row.key}`}>
                  {row.count}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
