import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import { ServiceRequestForm } from './ServiceRequestForm';
import { DEPARTMENTS, getDepartment } from '../../data/departments';

const DEFAULT_DEPARTMENT_ID = 'ict';

export const ServiceRequestPage: React.FC = () => {
  const { departmentId } = useParams<{ departmentId?: string }>();
  const navigate = useNavigate();

  const department =
    getDepartment(departmentId) ??
    DEPARTMENTS.find((d) => d.id === DEFAULT_DEPARTMENT_ID) ??
    DEPARTMENTS[0];

  return (
    <div className="app-page-wrapper">
      <AppHeader showAvatar={true} />

      <main style={{ minHeight: 'calc(100vh - 140px)', paddingBottom: '3rem' }}>
        <ServiceRequestForm
          department={department}
          onBack={() => navigate('/request-service')}
          onFinish={() => navigate('/requests')}
        />
      </main>

      <BottomNav />
    </div>
  );
};

export default ServiceRequestPage;
