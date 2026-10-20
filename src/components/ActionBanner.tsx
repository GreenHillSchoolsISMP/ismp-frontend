import React from 'react';

interface ActionBannerProps {
  onAssign: () => void;
  onEscalate: () => void;
  onFilter: () => void;
}

export const ActionBanner: React.FC<ActionBannerProps> = ({ onAssign, onEscalate, onFilter }) => (
  <div className="gh-banner">
    <div>
      <h2>Need to move fast on an incident?</h2>
      <p>Assign a technician, escalate an SLA breach, or filter the queue.</p>
    </div>
    <div className="gh-banner-actions">
      <button className="gh-btn-primary" onClick={onAssign}>
        Assign Technician
      </button>
      <button className="gh-btn-outline" onClick={onEscalate}>
        SLA Escalation Queue
      </button>
      <button className="gh-btn-outline" onClick={onFilter}>
        Filter
      </button>
    </div>
  </div>
);

export default ActionBanner;
