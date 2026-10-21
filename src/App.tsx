// import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AppProviders } from './context/AppProviders';
import Home from './pages/Home/Home';
import ReportFlow from './pages/ReportFlow';
import IncidentCategories from './pages/IncidentCategories/IncidentCategories';
import Requests from './pages/Requests/Requests';
import Notifications from './pages/Notifications/Notifications';
import Profile from './pages/Profile/Profile';
import Settings from './pages/Settings/Settings';
import { FaqsIndex, FaqDetail } from './pages/Faqs/Faqs';
import ServiceRequestPage from './pages/ServiceRequest/ServiceRequestPage';
import CampusLeadDashboard from './pages/Dashboard/CampusLeadDashboard';

export default function App() {
  return (
    <AppProviders>
      <div className="app-container">
        <Routes>
          <Route path="/" element={<Home />} />

          {/* Lead / Action Officer Dashboard */}
          <Route path="/dashboard" element={<CampusLeadDashboard />} />
          <Route path="/campus-lead" element={<CampusLeadDashboard />} />
          <Route path="/action-officer" element={<CampusLeadDashboard />} />
          <Route path="/lead-dashboard" element={<CampusLeadDashboard />} />

          {/* Category pickers */}
          <Route
            path="/report-incident"
            element={<IncidentCategories mode="incident" />}
          />
          <Route
            path="/request-service"
            element={<IncidentCategories mode="service" />}
          />

          {/* Service Request Direct Pages */}
          <Route
            path="/service-request"
            element={<ServiceRequestPage />}
          />
          <Route
            path="/service-request/:departmentId"
            element={<ServiceRequestPage />}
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
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />

          {/* Help */}
          <Route path="/faqs" element={<FaqsIndex />} />
          <Route path="/faqs/:departmentId" element={<FaqDetail />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </AppProviders>
  );
}