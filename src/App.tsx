// import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './api/queryClient';
import { AppProviders } from './context/AppProviders';
import PublicReport from './pages/PublicReport/PublicReport';
import { SideNavProvider } from './components/SideNav';
import Home from './pages/Home/Home';
import ReportFlow from './pages/ReportFlow';
import IncidentCategories from './pages/IncidentCategories/IncidentCategories';
import Requests from './pages/Requests/Requests';
import RequestDetail from './pages/Requests/RequestDetail';
import Notifications from './pages/Notifications/Notifications';
import Profile from './pages/Profile/Profile';
import Settings from './pages/Settings/Settings';
import TicketDetail from './pages/incidentreportticket';
import { FaqsIndex, FaqDetail } from './pages/Faqs/Faqs';
import { SupervisorDashboard } from './pages/SupervisorDashboard';
import { Incidents } from './pages/Incidents/Incidents';
import { ChangeTicketPriority } from './pages/ChangeTicketPriority/ChangeTicketPriority';
import { Reports } from './pages/Reports/Reports';
import { Team } from './pages/Team/Team';
import { SlaEscalations } from './pages/SlaEscalations/SlaEscalations';
import { Admindashboard } from './pages/Admindashboard/Admindashboard';

import {Admindashboard} from './pages/Admindashboard/Admindashboard';

export default function App() {
  return (
    <Routes>
      {/*
        Public reporting sits outside the staff shell: it must not mount the
        side navigation, the session providers or any staff data query. It is
        the first page people see, and /report keeps working for old links.
      */}
      <Route path="/" element={<PublicReportRoute />} />
      <Route path="/report" element={<PublicReportRoute />} />

      {/* A real login page lands here later; until then staff go straight in. */}
      <Route path="/login" element={<Navigate to="/staff" replace />} />

      <Route path="*" element={<StaffApp />} />
    </Routes>
  );
}

function PublicReportRoute() {
  return (
    <QueryClientProvider client={queryClient}>
      <PublicReport />
    </QueryClientProvider>
  );
}

function StaffApp() {
  return (
    <AppProviders>
      <SideNavProvider>
        <div className="app-container">
          <Routes>
            <Route path="/staff" element={<Home />} />

            <Route path="/dashboard" element={<SupervisorDashboard />} />
            <Route path="/admin" element={<Admindashboard />} />
            <Route path="/incidents/:incidentId" element={<SupervisorDashboard />} />
            <Route path="/dashboard/tickets/:ticketId" element={<SupervisorDashboard />} />
            <Route path="/change-ticket-priority" element={<ChangeTicketPriority />} />
            <Route path="/incidents" element={<Incidents />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/team" element={<Team />} />
            <Route path="/sla-escalations" element={<SlaEscalations />} />
            <Route path="/admin-dashboard" element={<Admindashboard />} />

            {/* Category pickers */}
            <Route
              path="/report-incident"
              element={<IncidentCategories mode="incident" />}
            />
            <Route
              path="/request-service"
              element={<IncidentCategories mode="service" />}
            />

            {/* Forms */}
            <Route
              path="/report-incident/:departmentId"
              element={<ReportFlow mode="incident" />}
            />
            <Route
              path="/request-service/:departmentId"
              element={<ReportFlow mode="service" />}
            />

            {/* Account */}
            <Route path="/requests" element={<Requests />} />
            <Route path="/requests/:ticketId" element={<RequestDetail />} />
            <Route path="/tickets/:ticketId" element={<TicketDetail />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<Settings />} />

            {/* Help */}
            <Route path="/faqs" element={<FaqsIndex />} />
            <Route path="/faqs/:departmentId" element={<FaqDetail />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </SideNavProvider>
    </AppProviders>
  );
}