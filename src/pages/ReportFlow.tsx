import React, { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '../components/PageHeader';
import { BottomNav } from '../components/BottomNav';
import { ReportForm } from '../components/ReportForm/ReportForm';
import type { FormMode } from '../components/ReportForm/ReportForm';
import type { IncidentFormData } from '../components/ReportForm/types';
import { useCampuses, useDepartments, useServices } from '../hooks/useCatalogue';
import { fetchServices, submitIncident, submitServiceRequest } from '../api/ismp';
import type { ServiceDto } from '../api/types';
import { OTHER_SERVICE, OTHER_SUBCATEGORY } from '../components/ReportForm/serviceFields';
import { useTickets } from '../context/AppDataContext';
import type { TicketKind } from '../context/AppDataContext';
import { useUser } from '../context/UserContext';
import { openAccountPage } from '../data/systems';
import './ReportFlow.css';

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
  const { departments } = useDepartments({ allowFallback: false });
  const { services } = useServices(
    mode === 'service' ? departmentId : undefined,
    { allowFallback: false }
  );
  const { campuses } = useCampuses({ allowFallback: false });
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
      // The requester may have switched team inside the form, so the request is
      // filed under the department the form reports, not only the page's own.
      const requestDepartment = data.department ?? String(department.id);
      const otherService = data.category === OTHER_SERVICE;

      let service: ServiceDto | undefined;
      if (!otherService) {
        service = services.find((item) => String(item.id) === data.category);
        if (!service) {
          // Not one of the page's own department's services (the requester
          // switched team in the form, say): look through every service.
          const everyService = await fetchServices();
          service = everyService.find(
            (item) => String(item.id) === data.category
          );
        }
        if (!service) {
          throw new Error(
            'The selected service is unavailable. Please choose a service and try again.'
          );
        }
      } else if (!data.service_other?.trim()) {
        throw new Error('Enter the service you need and try again.');
      }

      // A listed service is filed exactly as the service itself says: its own
      // department, category and subcategory. The backend rejects anything
      // else, so whatever the form holds about the team can never disagree
      // with the service that was picked. "Other" sends the typed name, and
      // the backend routes it to the chosen team.
      const subcategoryId = service
        ? service.service_subcategory ?? undefined
        : data.subcategory && data.subcategory !== OTHER_SUBCATEGORY
          ? Number(data.subcategory)
          : undefined;
      const ticket = await submitServiceRequest({
        ...(service
          ? { service: service.id, category: service.category }
          : { service_other: data.service_other?.trim() }),
        department: service ? service.department : Number(requestDepartment),
        ...(subcategoryId !== undefined
          ? { service_subcategory: subcategoryId }
          : {}),
        campus: Number(data.campus),
        school: data.school ? Number(data.school) : undefined,
        title: data.title,
        required_by: data.required_by
          ? new Date(data.required_by).toISOString()
          : undefined,
        description: data.description,
        attachments: data.attachments,
        ...(data.service_details &&
        Object.keys(data.service_details).length > 0
          ? { service_details: data.service_details }
          : {}),
      });

      recordTicket({
        id: ticket.ticketNumber,
        kind,
        categoryId: service ? String(service.category) : requestDepartment,
        categoryName:
          service?.category_name ??
          departments.find((item) => item.id === requestDepartment)?.name ??
          department.name,
        title: data.title,
        subcategory: service?.name ?? data.service_other?.trim() ?? '',
        location: data.location,
        description: data.description,
        campus: campusName(data.campus),
        requiredBy: data.required_by
          ? new Date(data.required_by).toISOString()
          : undefined,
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
      school: data.school ? Number(data.school) : undefined,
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
    <div className="form-route">
      {/* The same banner as every other staff page; the card keeps its own back header. */}
      <PageHeader
        title={mode === 'incident' ? 'Report an incident' : 'Request a service'}
      />

      <ReportForm
        mode={mode}
        // The URL already names the department, so its dropdowns load in parallel
        // with the department list instead of waiting for it.
        departmentId={department?.id ?? departmentId}
        department={department}
        reporter={
          isLoggedIn ? { name: profile.fullName, avatar: profile.avatar } : undefined
        }
        onOpenProfile={openAccountPage}
        onSubmit={handleSubmit}
        onBack={() => navigate(basePath)}
        onFinish={() => navigate('/requests')}
      />

      <BottomNav />
    </div>
  );
};

export default ReportFlow;
