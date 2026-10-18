import React, { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { IncidentReportForm } from './Incident Report/IncidentReportForm';
import type { FormMode } from './Incident Report/IncidentReportForm';
import type { IncidentFormData } from './Incident Report/types';
import { useCampuses, useDepartments, useServices } from '../hooks/useCatalogue';
import { submitIncident, submitServiceRequest } from '../api/ismp';
import { useTickets } from '../context/AppDataContext';
import type { TicketKind } from '../context/AppDataContext';
import { useUser } from '../context/UserContext';

interface ReportFlowProps {
  mode: FormMode;
}

/**
 * Router glue for the report form. The department is resolved from the backend
 * catalogue (URL segment first, first available department as a fallback) and
 * every submission is sent to the Django API. The ticket number shown in the
 * success popup is the one the backend generated.
 */
export const ReportFlow: React.FC<ReportFlowProps> = ({ mode }) => {
  const navigate = useNavigate();
  const { departmentId } = useParams<{ departmentId?: string }>();

  /*
   * The department and service ids below travel back to the API as part of a
   * submission, so they may only ever come from the API itself. The bundled
   * catalogue is a display-only safety net whose ids do not exist on the
   * server, and posting one is rejected with
   * `Invalid pk "<id>" - object does not exist`.
   */
  const {
    departments,
    isLoading: departmentsLoading,
    isError: departmentsError,
    refetch: refetchDepartments,
  } = useDepartments({ allowFallback: false });
  const { services } = useServices(
    mode === 'service' ? departmentId : undefined,
    { allowFallback: false }
  );
  const { campuses } = useCampuses();
  const { recordTicket } = useTickets();
  const { profile, isLoggedIn } = useUser();

  const campusName = (campusId: string) =>
    campuses.find((campus) => String(campus.id) === String(campusId))?.name ??
    campusId;

  const basePath = mode === 'service' ? '/request-service' : '/report-incident';

  const department = useMemo(() => {
    if (departments.length === 0) return undefined;
    return (
      departments.find((item) => item.id === String(departmentId)) ??
      departments[0]
    );
  }, [departments, departmentId]);

  /**
   * Why the form has nothing to offer, if it has nothing to offer. Without this
   * the user would be left with an empty dropdown and no explanation.
   */
  const catalogueError = departmentsError
    ? 'We could not load the department catalogue from the service desk.'
    : !department && !departmentsLoading
      ? 'The service desk catalogue is empty, so there is no department to report to.'
      : undefined;

  const handleSubmit = async (data: IncidentFormData): Promise<string> => {
    const kind: TicketKind = mode === 'service' ? 'service' : 'incident';

    // Without an API-sourced department there is no valid id to submit, and
    // sending one anyway is what produces `Invalid pk ... does not exist`.
    if (!department) {
      throw new Error(
        'The department catalogue is unavailable. Please reload and try again.'
      );
    }

    if (mode === 'service') {
      const service = services.find((item) => String(item.id) === data.category);

      const ticket = await submitServiceRequest({
        service: Number(data.category),
        category: service?.category_name || service?.name || 'Service request',
        description: [
          data.title,
          '',
          data.description,
          data.location ? `Location: ${data.location}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        reportedBy: profile.fullName || profile.username || 'Anonymous',
      });

      recordTicket({
        id: ticket.ticketNumber,
        kind,
        categoryId: department?.id ?? '',
        categoryName: service?.name ?? department?.name ?? 'Service request',
        title: data.title,
        subcategory: service?.name ?? '',
        location: data.location,
        description: data.description,
        campus: campusName(data.campus),
      });

      return ticket.ticketNumber;
    }

    const incident = await submitIncident({
      department: Number(department?.id),
      // The form only asks for a subcategory; the parent category is derived
      // from the chosen row and is omitted when it is unknown so the backend
      // can work it out from the subcategory itself.
      category: data.category ? Number(data.category) : undefined,
      subcategory: Number(data.subcategory),
      campus: Number(data.campus),
      title: data.title,
      location: data.location,
      description: data.description,
      reporter_name: profile.fullName,
      reporter_email: profile.email,
      reporter_phone: profile.phone,
      attachments: data.attachments,
    });

    recordTicket({
      id: incident.ticket_number,
      kind,
      categoryId: department?.id ?? String(incident.department),
      categoryName: incident.department_name ?? department?.name ?? 'Incident',
      title: incident.title,
      subcategory: incident.subcategory_name,
      location: incident.location,
      description: incident.description,
      campus: incident.campus_name,
      // The API keeps the uploads but never returns their names, so the ticket
      // page relies on this local snapshot.
      attachments: data.attachments.map((file) => ({
        name: file.name,
        size: file.size,
        type: file.type,
      })),
    });

    return incident.ticket_number;
  };

  return (
    <IncidentReportForm
      mode={mode}
      departmentId={department?.id}
      department={department}
      reporter={
        isLoggedIn ? { name: profile.fullName, avatar: profile.avatar } : undefined
      }
      onOpenProfile={() => navigate('/profile')}
      onSubmit={handleSubmit}
      onBack={() => navigate(basePath)}
      onFinish={() => navigate('/requests')}
      catalogueError={catalogueError}
      onRetryCatalogue={() => {
        refetchDepartments();
      }}
    />
  );
};

export default ReportFlow;
