import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { IncidentReportForm } from './Incident Report/IncidentReportForm';
import { ServiceRequestForm } from './ServiceRequest/ServiceRequestForm';
import type { FormMode } from './Incident Report/IncidentReportForm';
import type { IncidentFormData } from './Incident Report/types';
import { getDepartment } from '../data/departments';
import type { Option } from '../data/departments';
import { useTickets } from '../context/AppDataContext';
import type { TicketKind, Ticket } from '../context/AppDataContext';

const FALLBACK_DEPARTMENT_ID = 'ict';

interface ReportFlowProps {
  mode: FormMode;
}

/**
 * Router glue for incident reporting and service requests.
 * Renders ServiceRequestForm when mode is 'service', and IncidentReportForm when mode is 'incident'.
 */
export const ReportFlow: React.FC<ReportFlowProps> = ({ mode }) => {
  const navigate = useNavigate();
  const { departmentId } = useParams<{ departmentId?: string }>();
  const { createTicket } = useTickets();

  const department =
    getDepartment(departmentId) ?? getDepartment(FALLBACK_DEPARTMENT_ID);

  const basePath = mode === 'service' ? '/request-service' : '/report-incident';

  const handleIncidentSubmit = (data: IncidentFormData): Ticket => {
    const list: Option[] | undefined = department?.incidentTypes;
    const match = list?.find((option) => option.value === data.subcategory);

    return createTicket({
      kind: 'incident',
      categoryId: department?.id ?? FALLBACK_DEPARTMENT_ID,
      categoryName: department?.name ?? 'ICT / Technology',
      title: data.title,
      subcategory: match?.label ?? data.subcategory,
      location: data.location,
      description: data.description,
      campus: data.campus,
    });
  };

  if (mode === 'service') {
    return (
      <ServiceRequestForm
        department={department}
        onBack={() => navigate(basePath)}
        onFinish={() => navigate('/requests')}
      />
    );
  }

  return (
    <IncidentReportForm
      mode="incident"
      department={department}
      onSubmit={handleIncidentSubmit}
      onBack={() => navigate(basePath)}
      onFinish={() => navigate('/requests')}
    />
  );
};

export default ReportFlow;
