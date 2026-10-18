import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { IncidentReportForm } from './Incident Report/IncidentReportForm';
import type { FormMode } from './Incident Report/IncidentReportForm';
import type { IncidentFormData } from './Incident Report/types';
import { getDepartment } from '../data/departments';
import type { Option } from '../data/departments';
import { useTickets } from '../context/AppDataContext';
import type { TicketKind, Ticket } from '../context/AppDataContext';
import { useUser } from '../context/UserContext';

const FALLBACK_DEPARTMENT_ID = 'ict';

interface ReportFlowProps {
  mode: FormMode;
}

/**
 * Router glue for the report form. It resolves the department from the URL,
 * creates the ticket in app state and hands the new ticket back to the form
 * so it can show the "Request Received!" popup.
 */
export const ReportFlow: React.FC<ReportFlowProps> = ({ mode }) => {
  const navigate = useNavigate();
  const { departmentId } = useParams<{ departmentId?: string }>();
  const { createTicket } = useTickets();
  const { profile, isLoggedIn } = useUser();

  const department =
    getDepartment(departmentId) ?? getDepartment(FALLBACK_DEPARTMENT_ID);

  const basePath = mode === 'service' ? '/request-service' : '/report-incident';

  const handleSubmit = (data: IncidentFormData): Ticket => {
    const list: Option[] | undefined =
      mode === 'service' ? department?.serviceTypes : department?.incidentTypes;
    const match = list?.find((option) => option.value === data.subcategory);
    const kind: TicketKind = mode === 'service' ? 'service' : 'incident';

    return createTicket({
      kind,
      categoryId: department?.id ?? FALLBACK_DEPARTMENT_ID,
      categoryName: department?.name ?? 'ICT / Technology',
      title: data.title,
      subcategory: match?.label ?? data.subcategory,
      location: data.location,
      description: data.description,
      campus: data.campus,
      attachments: data.attachments.map((file) => ({
        name: file.name,
        size: file.size,
        type: file.type,
      })),
    });
  };

  return (
    <IncidentReportForm
      mode={mode}
      department={department}
      reporter={
        isLoggedIn ? { name: profile.fullName, avatar: profile.avatar } : undefined
      }
      onOpenProfile={() => navigate('/profile')}
      onSubmit={handleSubmit}
      onBack={() => navigate(basePath)}
      onFinish={() => navigate('/requests')}
    />
  );
};

export default ReportFlow;
