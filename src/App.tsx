// import React from 'react';
import Callback from './pages/Callback';
import { lazy, Suspense } from 'react';
import type { ReactNode } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './api/queryClient';
import { AppProviders } from './context/AppProviders';
import PublicReport from './pages/PublicReport/PublicReport';
import SignInRedirect from './pages/SignInRedirect/SignInRedirect';
import { SideNavProvider } from './components/SideNav';
import { AppBlank, AppSkeleton } from './components/AppLoading/AppLoading';
import AuthErrorScreen from './components/AuthErrorScreen/AuthErrorScreen';
import { RoleLanding } from './components/RoleLanding';
import { RoleGuard } from './components/RoleGuard';
import { useUser } from './context/UserContext';
import { dashboardPathForRole, isSsoEnabled } from './api/sso';
import {
  loadAdmindashboard,
  loadCampusActionOfficer,
  loadHome,
  loadSupervisorDashboard,
  useWorkspaceReady,
} from './routePreload';
import { DEMO_LOGIN_PATH, isDemoLoginEnabled } from './api/demoLogin';
import {
  ADMIN_PAGE_ROLES,
  DASHBOARD_PAGE_ROLES,
  ESCALATION_PAGE_ROLES,
  OFFICER_PAGE_ROLES,
  TICKET_PAGE_ROLES,
  OVERVIEW_PAGE_ROLES,
  REPORTS_PAGE_ROLES,
  RESOURCE_PAGE_ROLES,
  WORKLOAD_PAGE_ROLES,
} from './utils/roleAccess';

/*
 * Staff pages are loaded on demand so the first screen only downloads the code
 * it needs. Pages with named exports are re-exposed as defaults for `lazy`.
 */
const Home = lazy(loadHome);
const ReportFlow = lazy(() => import('./pages/ReportFlow'));
const DemoLogin = lazy(() => import('./pages/DemoLogin/DemoLogin'));
const RateByLink = lazy(() => import('./pages/ReporterFeedback/RateByLink'));
const ReporterFeedback = lazy(
  () => import('./pages/ReporterFeedback/ReporterFeedback')
);
const IncidentCategories = lazy(
  () => import('./pages/IncidentCategories/IncidentCategories')
);
const Requests = lazy(() => import('./pages/Requests/Requests'));
const RequestDetail = lazy(() => import('./pages/Requests/RequestDetail'));
const Notifications = lazy(() => import('./pages/Notifications/Notifications'));
const Profile = lazy(() => import('./pages/Profile/Profile'));
const Settings = lazy(() => import('./pages/Settings/Settings'));
const TicketDetail = lazy(() => import('./pages/incidentreportticket'));
const FaqsIndex = lazy(() =>
  import('./pages/Faqs/Faqs').then((m) => ({ default: m.FaqsIndex }))
);
const FaqDetail = lazy(() =>
  import('./pages/Faqs/Faqs').then((m) => ({ default: m.FaqDetail }))
);
const SupervisorDashboard = lazy(loadSupervisorDashboard);
const QueueListPage = lazy(() =>
  import('./pages/SupervisorDashboard/QueueListPage').then((m) => ({
    default: m.QueueListPage,
  }))
);
const CampusActionOfficer = lazy(loadCampusActionOfficer);
const EscalatedToMe = lazy(() => import('./pages/EscalatedToMe/EscalatedToMe'));
const SlaEscalations = lazy(() =>
  import('./pages/SlaEscalations/SlaEscalations').then((m) => ({
    default: m.SlaEscalations,
  }))
);
const TicketMovements = lazy(() =>
  import('./pages/TicketMovements/TicketMovements').then((m) => ({
    default: m.TicketMovements,
  }))
);
const Admindashboard = lazy(loadAdmindashboard);
const ActiveEscalationsPage = lazy(() =>
  import('./pages/Admindashboard/ActiveEscalationsPage').then((m) => ({
    default: m.ActiveEscalationsPage,
  }))
);
const AdminFaqManagement = lazy(() =>
  import('./pages/Admindashboard/AdminFaqManagement').then((m) => ({
    default: m.AdminFaqManagement,
  }))
);
const SlaConfigurationPage = lazy(() =>
  import('./pages/Admindashboard/SlaConfigurationPage').then((m) => ({
    default: m.SlaConfigurationPage,
  }))
);
const AdminCatalogue = lazy(() =>
  import('./pages/AdminCatalogue/AdminCatalogue').then((m) => ({
    default: m.AdminCatalogue,
  }))
);
const TeamWorkload = lazy(() => import('./pages/TeamWorkload/TeamWorkload'));
const ResourceRegister = lazy(() => import('./pages/ResourceRegister/ResourceRegister'));
const ResourceDetail = lazy(() => import('./pages/ResourceRegister/ResourceDetail'));
const BookingsCalendar = lazy(() => import('./pages/Bookings/BookingsCalendar'));
const IssuanceReturns = lazy(() => import('./pages/Issuance/IssuanceReturns'));
const WorkOrders = lazy(() => import('./pages/WorkOrders/WorkOrders'));
const Overview = lazy(() => import('./pages/Overview/Overview'));
const Reports = lazy(() => import('./pages/Reports/Reports'));
const AuditLog = lazy(() =>
  import('./pages/AuditLog/AuditLog').then((m) => ({ default: m.AuditLog }))
);

export default function App() {
  return (
    <Routes>
      {/*
        The root path is the staff app itself, so signing in lands on the role's
        own home: one address is handed out by the workspace, and there is no
        page between the card and the screen. Public reporting is still served
        at /report, which keeps old links working.
      */}
      <Route path="/report" element={<PublicReportRoute />} />

      {/* The stars in the "resolved" email: rating needs no sign in. */}
      <Route
        path="/rate/:token"
        element={
          <Suspense fallback={<div className="page-loading" role="status" aria-label="Loading" />}>
            <RateByLink />
          </Suspense>
        }
      />

      {/* Sign in lives in the auth front end, so /login leaves the same way. */}
      <Route
        path="/login"
        element={
          isDemoLoginEnabled() ? (
            <Navigate to={DEMO_LOGIN_PATH} replace />
          ) : (
            <SignInRedirect />
          )
        }
      />
      {/* Demo sign-in for the demo accounts; it only exists when the build turns it on. */}
      {isDemoLoginEnabled() && (
        <Route
          path={DEMO_LOGIN_PATH}
          element={
            <Suspense fallback={<div className="page-loading" role="status" aria-label="Loading" />}>
              <DemoLogin />
            </Suspense>
          }
        />
      )}
      <Route path="/callback" element={<Callback />} />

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
      <StaffAuthGate>
        <SideNavProvider>
          <div className="app-container">
            <Suspense fallback={<div className="page-loading" role="status" aria-label="Loading" />}>
            <Routes>
            <Route
              path="/"
              element={
                isDemoLoginEnabled() ? (
                  <Navigate to={DEMO_LOGIN_PATH} replace />
                ) : isSsoEnabled() ? (
                  <RoleHomeRedirect />
                ) : (
                  <SignInRedirect />
                )
              }
            />
            <Route path="/staff" element={<StaffHome />} />
            {/* Every role can open Home here; /staff alone is a landing only. */}
            <Route path="/staff/home" element={<Home />} />

            <Route
              path="/dashboard"
              element={
                <RoleGuard roles={DASHBOARD_PAGE_ROLES} page="the dashboard">
                  <SupervisorDashboard />
                </RoleGuard>
              }
            />
              <Route
              path="/dashboard/all-incidents"
              element={
                <RoleGuard roles={DASHBOARD_PAGE_ROLES} page="the dashboard">
                  <QueueListPage kind="incident" />
                </RoleGuard>
              }
            />
            <Route
              path="/dashboard/all-requests"
              element={
                <RoleGuard roles={DASHBOARD_PAGE_ROLES} page="the dashboard">
                  <QueueListPage kind="service" />
                </RoleGuard>
              }
            />
            <Route
              path="/officer"
              element={
                <RoleGuard roles={OFFICER_PAGE_ROLES} page="the campus queue">
                  <CampusActionOfficer />
                </RoleGuard>
              }
            />
            <Route
              path="/facilities-overview"
              element={
                <RoleGuard roles={OVERVIEW_PAGE_ROLES} page="the overview">
                  <Overview />
                </RoleGuard>
              }
            />
            <Route
              path="/facilities-reports"
              element={
                <RoleGuard roles={REPORTS_PAGE_ROLES} page="reports and analytics">
                  <Reports />
                </RoleGuard>
              }
            />
            <Route
              path="/officer/incidents"
              element={
                <RoleGuard roles={OFFICER_PAGE_ROLES} page="the campus queue">
                  <CampusActionOfficer kind="incident" />
                </RoleGuard>
              }
            />
            <Route
              path="/officer/service-requests"
              element={
                <RoleGuard roles={OFFICER_PAGE_ROLES} page="the campus queue">
                  <CampusActionOfficer kind="service" />
                </RoleGuard>
              }
            />
            <Route
              path="/officer/tickets/:ticketId"
              element={
                <RoleGuard roles={TICKET_PAGE_ROLES} page="the campus queue">
                  <CampusActionOfficer />
                </RoleGuard>
              }
            />
            <Route
              path="/escalations"
              element={
                <RoleGuard roles={ESCALATION_PAGE_ROLES} page="the escalations">
                  <EscalatedToMe />
                </RoleGuard>
              }
            />
            <Route
              path="/admin"
              element={
                <RoleGuard roles={ADMIN_PAGE_ROLES} page="the admin settings">
                  <Admindashboard />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/escalations"
              element={
                <RoleGuard roles={ADMIN_PAGE_ROLES} page="the admin settings">
                  <ActiveEscalationsPage />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/faqs"
              element={
                <RoleGuard roles={ADMIN_PAGE_ROLES} page="FAQ management">
                  <AdminFaqManagement />
                </RoleGuard>
              }
            />
            <Route
              path="/resources"
              element={
                <RoleGuard roles={RESOURCE_PAGE_ROLES} page="the resource register">
                  <ResourceRegister />
                </RoleGuard>
              }
            />
            <Route
              path="/bookings"
              element={
                <RoleGuard roles={RESOURCE_PAGE_ROLES} page="bookings and the calendar">
                  <BookingsCalendar />
                </RoleGuard>
              }
            />
            <Route
              path="/issuance"
              element={
                <RoleGuard roles={RESOURCE_PAGE_ROLES} page="issuance and returns">
                  <IssuanceReturns />
                </RoleGuard>
              }
            />
            <Route
              path="/work-orders"
              element={
                <RoleGuard roles={RESOURCE_PAGE_ROLES} page="work orders">
                  <WorkOrders />
                </RoleGuard>
              }
            />
            <Route
              path="/resources/:id"
              element={
                <RoleGuard roles={RESOURCE_PAGE_ROLES} page="the resource register">
                  <ResourceDetail />
                </RoleGuard>
              }
            />
            <Route
              path="/team-workload/officers"
              element={
                <RoleGuard roles={WORKLOAD_PAGE_ROLES} page="team workload">
                  <TeamWorkload />
                </RoleGuard>
              }
            />
            <Route
              path="/team-workload"
              element={
                <RoleGuard roles={WORKLOAD_PAGE_ROLES} page="team workload">
                  <TeamWorkload />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/catalogue"
              element={
                <RoleGuard roles={ADMIN_PAGE_ROLES} page="the admin settings">
                  <AdminCatalogue />
                </RoleGuard>
              }
            />
            <Route
              path="/sla-configuration"
              element={
                <RoleGuard roles={ADMIN_PAGE_ROLES} page="the admin settings">
                  <SlaConfigurationPage />
                </RoleGuard>
              }
            />
            <Route
              path="/incidents/:incidentId"
              element={
                <RoleGuard roles={DASHBOARD_PAGE_ROLES} page="the dashboard">
                  <SupervisorDashboard />
                </RoleGuard>
              }
            />
            <Route
              path="/dashboard/tickets/:ticketId"
              element={
                <RoleGuard roles={DASHBOARD_PAGE_ROLES} page="the dashboard">
                  <SupervisorDashboard />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/audit-log"
              element={
                <RoleGuard roles={ADMIN_PAGE_ROLES} page="the audit log">
                  <AuditLog />
                </RoleGuard>
              }
            />
            <Route
              path="/sla-escalations"
              element={
                <RoleGuard roles={ESCALATION_PAGE_ROLES} page="the escalations">
                  <SlaEscalations />
                </RoleGuard>
              }
            />
            <Route path="/ticket-movements" element={<TicketMovements />} />
            <Route
              path="/admin-dashboard"
              element={
                <RoleGuard roles={ADMIN_PAGE_ROLES} page="the admin settings">
                  <Admindashboard />
                </RoleGuard>
              }
            />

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
            <Route
              path="/reporterFeedback/:ticketId"
              element={<ReporterFeedback />}
            />
            <Route path="/tickets/:ticketId" element={<TicketDetail />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<Settings />} />

            {/* Help */}
            <Route path="/faqs" element={<FaqsIndex />} />
            <Route path="/faqs/:departmentId" element={<FaqDetail />} />

            {/*
              Unknown paths are not staff pages: send them back to the root so
              they leave for the auth front end like "/" does.
            */}
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </Suspense>
          </div>
        </SideNavProvider>
      </StaffAuthGate>
    </AppProviders>
  );
}

/**
 * The root path once someone is signed in: straight to the home of their role,
 * so the address the workspace opens works for every role with no page between.
 */
function RoleHomeRedirect() {
  const { profile } = useUser();
  return <Navigate to={dashboardPathForRole(profile.role)} replace />;
}

function StaffHome() {
  const { profile } = useUser();
  return (
    <RoleLanding role={profile.role}>
      <Home />
    </RoleLanding>
  );
}

function StaffAuthGate({ children }: { children: ReactNode }) {
  const {
    accessDenied,
    authError,
    isLoggedIn,
    profile,
    retrySignIn,
    returningUser,
    syncError,
  } = useUser();
  const { pathname } = useLocation();
  // The code of the page they land on is fetched while the session is still
  // being confirmed, so the side menu and the page appear together.
  const workspaceReady = useWorkspaceReady(
    isLoggedIn && !accessDenied,
    profile.role,
    pathname
  );
  if (!isSsoEnabled()) return <>{children}</>;
  if (accessDenied) {
    return (
      <AuthErrorScreen
        title="You don't have access to ISMP."
        message={syncError || 'Contact your administrator if you need access.'}
        showWorkspaceLink
      />
    );
  }
  if (isLoggedIn) {
    // Signed in: nothing to say, only the page to wait for.
    if (!workspaceReady) return returningUser ? <AppSkeleton /> : <AppBlank />;
    return <>{children}</>;
  }
  if (authError) {
    return (
      <AuthErrorScreen
        title="We can't reach ISMP right now."
        message="Check your connection and try again."
        onRetry={retrySignIn}
        showWorkspaceLink
      />
    );
  }
  // Nobody is known yet: auth is being asked, and the browser leaves for auth
  // as soon as the answer is "nobody signed in". A browser that signed in
  // before sees the frame it is about to get, in grey; a first visit sees a
  // plain page in the app colour until there is something true to show.
  return returningUser ? <AppSkeleton /> : <AppBlank />;
}