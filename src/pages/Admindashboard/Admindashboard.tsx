import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import './AdminDashboard.css';

export const Admindashboard: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="admin-layout">
      
      {/* SIDEBAR */}
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-logo-badge">G</div>
          <span>ISMP Admin</span>
        </div>
        <nav className="admin-nav">
          <a href="#home" onClick={() => navigate('/staff')} className="admin-nav-item">Home</a>
          <a href="#dashboard" className="admin-nav-item active">Dashboard</a>
          <a href="#tickets" className="admin-nav-item">Tickets</a>
          <a href="#users" className="admin-nav-item">Users</a>
          <a href="#reports" className="admin-nav-item">Reports</a>
        </nav>
      </aside>

      {/* MAIN CONTENT */}
      <main className="admin-main">
        
        {/* HEADER */}
        <header className="admin-header">
          <h1>Admin Dashboard</h1>
          <div className="admin-user-profile">
            <Bell size={18} className="admin-bell-icon" />
            <div className="admin-avatar">OJ</div>
            <span>Okello John</span>
          </div>
        </header>

        {/* STATS OVERVIEW */}
        <section className="admin-stats-grid">
          <div className="admin-card">
            <span className="admin-card-title">Closed Rate</span>
            <h2>99.94%</h2>
          </div>
          <div className="admin-card">
            <span className="admin-card-title">SLA Compliance</span>
            <h2>94.2%</h2>
          </div>
          <div className="admin-card">
            <span className="admin-card-title">Pending Backlog</span>
            <h2>12</h2>
          </div>
        </section>

        {/* RECENT INCIDENTS TABLE */}
        <section className="admin-table-card">
          <h3 className="admin-table-title">Recent Incidents</h3>
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Title</th>
                <th>Type</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>INC-A-001</td>
                <td>Projector down maintenance</td>
                <td>ICT</td>
                <td><span className="admin-badge">Investigating</span></td>
              </tr>
              <tr>
                <td>INC-A-002</td>
                <td>Projector networking issue</td>
                <td>ICT</td>
                <td><span className="admin-badge">In Progress</span></td>
              </tr>
            </tbody>
          </table>
        </section>

      </main>
    </div>
  );
};

export default Admindashboard;