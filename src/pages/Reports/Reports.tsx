import React from 'react';
import { CircleCheck, Clock, Timer, Tickets } from 'lucide-react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { MetricCard } from '../../components/metricCard';
import { INITIAL_INCIDENTS, RECENT_TICKETS } from '../../data/mockData';

const departments = Array.from(
  new Set([...INITIAL_INCIDENTS.map((i) => i.department), ...RECENT_TICKETS.map((t) => t.department)]),
).sort();

const summaryFor = (department: string) => {
  const incidents = INITIAL_INCIDENTS.filter((i) => i.department === department);
  const tickets = RECENT_TICKETS.filter((t) => t.department === department);

  return {
    open: incidents.length,
    breached: incidents.filter((i) => i.sla === 'Breached').length,
    atRisk: incidents.filter((i) => i.sla === 'At Risk').length,
    tickets: tickets.length,
    resolved: tickets.filter((t) => t.status === 'Resolved').length,
  };
};

export const Reports: React.FC = () => {
  const breached = INITIAL_INCIDENTS.filter((i) => i.sla === 'Breached').length;
  const atRisk = INITIAL_INCIDENTS.filter((i) => i.sla === 'At Risk').length;
  const resolved = RECENT_TICKETS.filter((t) => t.status === 'Resolved').length;

  return (
    <DashboardLayout title="Reports" subtitle="Tier 2 Dispatcher | Campus Performance">
      <div className="gh-section-head">
        <h2>Operational Reports</h2>
        <span className="gh-muted">Current week</span>
      </div>

      <div className="gh-metrics">
        <MetricCard
          title="Open Incidents"
          value={INITIAL_INCIDENTS.length}
          trend="live queue"
          trendType="up"
          icon={Tickets}
          tone="blue"
        />
        <MetricCard title="SLA Breached" value={breached} trend="needs escalation" trendType="up" icon={Timer} tone="rose" />
        <MetricCard title="SLA At Risk" value={atRisk} trend="watch closely" trendType="down" icon={Clock} tone="amber" />
        <MetricCard title="Resolved" value={resolved} trend="closed tickets" trendType="up" icon={CircleCheck} tone="green" />
      </div>

      <div className="gh-card">
        <div className="gh-table-head">
          <h2>Breakdown by department</h2>
        </div>

        <div className="gh-table-wrap">
          <table className="gh-table">
            <thead>
              <tr>
                <th>Department</th>
                <th>Open incidents</th>
                <th>SLA breached</th>
                <th>SLA at risk</th>
                <th>Recent tickets</th>
                <th>Resolved</th>
              </tr>
            </thead>
            <tbody>
              {departments.map((department) => {
                const summary = summaryFor(department);
                return (
                  <tr key={department} data-testid={`report-row-${department.toLowerCase()}`}>
                    <td>{department}</td>
                    <td className="gh-muted">{summary.open}</td>
                    <td className="gh-muted">{summary.breached}</td>
                    <td className="gh-muted">{summary.atRisk}</td>
                    <td className="gh-muted">{summary.tickets}</td>
                    <td className="gh-muted">{summary.resolved}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Reports;
