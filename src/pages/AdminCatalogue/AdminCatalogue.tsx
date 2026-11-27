import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { fetchDepartments } from '../../api/ismp';
import { useDepartments } from '../../hooks/useCatalogue';
import { PageBanner } from '../../components/PageBanner';
import { CatalogueEditor, type EditorTarget } from './CatalogueEditor';
import { DepartmentModal } from './DepartmentModal';
import { IncidentFlowPanel } from './IncidentFlowPanel';
import { ServiceFlowPanel } from './ServiceFlowPanel';
import './AdminCatalogue.css';

type TabKey = 'incidents' | 'services';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'incidents', label: 'Incident flow' },
  { key: 'services', label: 'Service request flow' },
];

type DepartmentDialog = { mode: 'add' } | { mode: 'edit' } | null;

/**
 * Admin-only catalogue management.
 *
 * Everything hangs off a department, shown as a card with its picture. Pick
 * one, then manage its two flows: the incident categories, subcategories and
 * titles, and the service categories, subcategories, services and titles.
 * Whatever is added here is read from the API by the report and request
 * forms, so it works the same way as what was there to begin with.
 */
export const AdminCatalogue: React.FC = () => {
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState('');
  const [tab, setTab] = useState<TabKey>('incidents');
  const [departmentDialog, setDepartmentDialog] = useState<DepartmentDialog>(null);
  const [editor, setEditor] = useState<EditorTarget | null>(null);
  const [notice, setNotice] = useState('');

  // The cards use the same departments (and pictures) the home screens do.
  const { departments, isLoading, isError, refetch } = useDepartments({
    allowFallback: false,
  });
  // The edit form needs what is actually saved, not the display fallbacks.
  const rawDepartments = useQuery({
    queryKey: ['admin-catalogue', 'departments'],
    queryFn: fetchDepartments,
  });

  const selected = departments.find((department) => department.id === selectedId);
  const selectedRaw = useMemo(
    () => rawDepartments.data?.find((department) => String(department.id) === selectedId),
    [rawDepartments.data, selectedId]
  );
  const departmentId = selected ? Number(selected.id) : 0;

  return (
    <main className="catalogue-page">
      <PageBanner
        title="Catalogue management"
        subtitle="Add departments with a picture, then the categories, subcategories, services and titles people choose from."
        actions={
          <button
            type="button"
            className="page-banner__btn"
            onClick={() => navigate('/admin')}
          >
            Back to dashboard
          </button>
        }
      />

      {notice && (
        <p className="catalogue-notice" role="status">
          {notice}
        </p>
      )}

      <section className="catalogue-depts" aria-label="Departments">
        {isLoading ? (
          <p className="catalogue-muted">Loading departments…</p>
        ) : isError ? (
          <p className="catalogue-error" role="alert">
            We couldn&apos;t load the departments.{' '}
            <button type="button" className="catalogue-btn" onClick={() => refetch()}>
              Try again
            </button>
          </p>
        ) : (
          <ul className="catalogue-depts__grid">
            {departments.map((department) => (
              <li key={department.id}>
                <button
                  type="button"
                  className={`catalogue-dept${department.id === selectedId ? ' is-selected' : ''}`}
                  aria-pressed={department.id === selectedId}
                  onClick={() => {
                    setSelectedId(department.id);
                    setNotice('');
                  }}
                >
                  <img src={department.image} alt="" className="catalogue-dept__image" />
                  <span className="catalogue-dept__name">{department.name}</span>
                  {department.offersIncidents === false && department.offersServices === false && (
                    <span className="catalogue-dept__tag">FAQs only</span>
                  )}
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                className="catalogue-dept catalogue-dept--add"
                onClick={() => {
                  setNotice('');
                  setDepartmentDialog({ mode: 'add' });
                }}
              >
                <Plus size={22} aria-hidden="true" />
                <span className="catalogue-dept__name">Add department</span>
              </button>
            </li>
          </ul>
        )}
      </section>

      {!selected ? (
        !isLoading && (
          <p className="catalogue-muted">
            Choose a department to manage its categories, subcategories, services and
            titles.
          </p>
        )
      ) : (
        <>
          <div className="catalogue-selected">
            <div>
              <h2>{selected.name}</h2>
              <p className="catalogue-muted">{selected.description || selected.tagline}</p>
            </div>
            <button
              type="button"
              className="catalogue-btn"
              onClick={() => setDepartmentDialog({ mode: 'edit' })}
              disabled={!selectedRaw}
            >
              <Pencil size={15} aria-hidden="true" />
              Edit department
            </button>
          </div>

          <div className="catalogue-tabs-row">
            <div className="catalogue-tabs" role="tablist" aria-label="Catalogue area">
              {TABS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  id={`catalogue-tab-${item.key}`}
                  aria-selected={tab === item.key}
                  aria-controls="catalogue-panel"
                  className={`catalogue-tab${tab === item.key ? ' is-active' : ''}`}
                  onClick={() => {
                    setTab(item.key);
                    setNotice('');
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <section
            className="catalogue-panel"
            id="catalogue-panel"
            role="tabpanel"
            aria-labelledby={`catalogue-tab-${tab}`}
          >
            {(tab === 'incidents' ? selected.offersIncidents : selected.offersServices) ===
            false ? (
              <p className="catalogue-muted" data-testid="flow-off">
                {selected.name} is not offered in the{' '}
                {tab === 'incidents' ? 'incident' : 'service request'} flow, so people do not see
                it there.{' '}
                <button
                  type="button"
                  className="catalogue-btn"
                  onClick={() => setDepartmentDialog({ mode: 'edit' })}
                  disabled={!selectedRaw}
                >
                  Change where it appears
                </button>
              </p>
            ) : tab === 'incidents' ? (
              <IncidentFlowPanel
                key={departmentId}
                departmentId={departmentId}
                departmentName={selected.name}
                onEdit={(target) => {
                  setNotice('');
                  setEditor(target);
                }}
              />
            ) : (
              <ServiceFlowPanel
                key={departmentId}
                departmentId={departmentId}
                departmentName={selected.name}
                onEdit={(target) => {
                  setNotice('');
                  setEditor(target);
                }}
              />
            )}
          </section>
        </>
      )}

      <DepartmentModal
        open={departmentDialog !== null}
        department={departmentDialog?.mode === 'edit' ? selectedRaw : undefined}
        onClose={() => setDepartmentDialog(null)}
        onSaved={(saved, message) => {
          setSelectedId(String(saved.id));
          setNotice(message);
        }}
      />

      <CatalogueEditor
        target={editor}
        onClose={() => setEditor(null)}
        onSaved={setNotice}
      />
    </main>
  );
};

export default AdminCatalogue;
