import React from 'react';
import { CheckCircle2, Clock, Timer, Ticket } from 'lucide-react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { MetricCard } from '../../components/metricCard';
import { INITIAL_INCIDENTS, RECENT_TICKETS } from '../../data/mockData';

const DEPARTMENTS = Array.from(
  new Set([...INITIAL_INCIDENTS.map((item) => item.department), ...RECENT_TICKETS.map((item) => item.department)]),
).sort();

const breakdownFor = (department: string) => {
  const incidents = INITIAL_INCIDENTS.filter((item) => item.department === department);
  const tickets = RECENT_TICKETS.filter((item) => item.department === department);
  return {
    open: incidents.length,
    breached: incidents.filter((item) => item.sla === 'Breached').length,
    atRisk: incidents.filter((item) => item.sla === 'At Risk').length,
    tickets: tickets.length,
    resolved: tickets.filter((item) => item.status === 'Resolved').length,
  };
};

export const Reports: React.FC = () => {
  const breached = INITIAL_INCIDENTS.filter((item) => item.sla === 'Breached').length;
  const atRisk = INITIAL_INCIDENTS.filter((item) => item.sla === 'At Risk').length;
  const resolved = RECENT_TICKETS.filter((item) => item.status === 'Resolved').length;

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
          icon={Ticket}
          tone="blue"
        />
        <MetricCard title="SLA Breached" value={breached} trend="needs escalation" trendType="up" icon={Timer} tone="rose" />
        <MetricCard title="SLA At Risk" value={atRisk} trend="watch closely" trendType="down" icon={Clock} tone="amber" />
        <MetricCard title="Resolved" value={resolved} trend="closed tickets" trendType="up" icon={CheckCircle2} tone="green" />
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
              {DEPARTMENTS.map((department) => {
                const row = breakdownFor(department);
                return (
                  <tr key={department} data-testid={`report-row-${department.toLowerCase()}`}>
                    <td>{department}</td>
                    <td className="gh-muted">{row.open}</td>
                    <td className="gh-muted">{row.breached}</td>
                    <td className="gh-muted">{row.atRisk}</td>
                    <td className="gh-muted">{row.tickets}</td>
                    <td className="gh-muted">{row.resolved}</td>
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
