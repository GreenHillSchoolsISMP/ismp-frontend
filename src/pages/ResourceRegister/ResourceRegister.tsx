import React, { useEffect, useMemo, useState } from 'react';
import { useTransientMessage } from '../../hooks/useTransientMessage';
import { Link, useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Armchair,
  ArrowLeftRight,
  Boxes,
  Building2,
  Bus,
  Check,
  Download,
  Laptop,
  Layers,
  Package,
  Plus,
  Presentation,
  Projector,
  Search,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { PageBanner } from '../../components/PageBanner';
import { PageBackButton } from '../../components/PageBackButton';
import { StatCard } from '../../components/StatCard/StatCard';
import { StatGrid } from '../../components/StatGrid/StatGrid';
import { useOptionalUser } from '../../context/UserContext';
import { dashboardPathForRole } from '../../api/sso';
import { useCampuses, useDepartments } from '../../hooks/useCatalogue';
import {
  RESOURCE_TYPES,
  createResource,
  fetchResources,
  type ResourceFilters,
  type ResourceRow,
  type ResourceType,
} from '../../api/resources';
import { downloadText } from '../TeamWorkload/workloadFormat';
import { AddResourceDialog } from './ResourceDialogs';
import { barTone, buildRegisterCsv, resourceStatus, utilisationText } from './resourceFormat';
import './ResourceRegister.css';

const TYPE_ICONS: Record<ResourceType, LucideIcon> = {
  FURNITURE: Armchair,
  AV_EQUIPMENT: Projector,
  TEACHING_AIDS: Presentation,
  IT_EQUIPMENT: Laptop,
  KITCHEN_EQUIPMENT: UtensilsCrossed,
  VEHICLE: Bus,
  VENUE: Building2,
  SHARED_SERVICE: Sparkles,
  OTHER: Package,
};

/** One resource: its four numbers, how full it is, and a way in. */
export const ResourceCard: React.FC<{ row: ResourceRow }> = ({ row }) => {
  const Icon = TYPE_ICONS[row.resource_type] ?? Package;
  const status = resourceStatus(row);
  return (
    <article className={`rr-card${row.is_active ? '' : ' is-retired'}`} data-testid={`resource-card-${row.id}`}>
      <div className="rr-card__top">
        <span className="rr-card__icon" aria-hidden="true">
          <Icon size={18} />
        </span>
        <span className={`rr-pill rr-pill--${status.tone}`}>{status.label}</span>
      </div>
      <h3 className="rr-card__name">{row.name}</h3>
      <p className="rr-card__meta">
        {row.code} · {row.type_label} · {row.campus}
        {row.is_bookable ? ' · Booked by time' : ''}
      </p>
      <dl className="rr-nums">
        <div>
          <dd>{row.total}</dd>
          <dt>Total</dt>
        </div>
        <div>
          <dd>{row.allocated}</dd>
          <dt>Allocated</dt>
        </div>
        <div>
          <dd>{row.available}</dd>
          <dt>Available</dt>
        </div>
        <div>
          <dd>{row.pending}</dd>
          <dt>Pending</dt>
        </div>
      </dl>
      <div
        className={`rr-bar rr-bar--${barTone(row)}`}
        role="img"
        aria-label={`${row.utilisation_percent}% utilised`}
      >
        <i style={{ width: `${Math.min(100, row.utilisation_percent)}%` }} />
      </div>
      <div className="rr-card__foot">
        <span>{utilisationText(row)}</span>
        <span>Net available {row.net_available}</span>
      </div>
      <Link className="rr-card__link" to={`/resources/${row.id}`} aria-label={`View resource ${row.name}`}>
        View resource &rarr;
      </Link>
    </article>
  );
};

/**
 * The resource register: what each department keeps for the school to use,
 * how much of it is out, and how much is free. The server decides which
 * resources a person sees and what they may change; the page only filters.
 */
export const ResourceRegister: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useOptionalUser();
  const role = user?.profile.role ?? '';
  const backPath = dashboardPathForRole(role);

  const [type, setType] = useState('');
  const [campus, setCampus] = useState('');
  const [department, setDepartment] = useState('');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [includeRetired, setIncludeRetired] = useState(false);
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useTransientMessage();

  // The search waits for a pause in typing, so each key is not a request.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const filters = useMemo<ResourceFilters>(
    () => ({ type, campus, department, search, includeRetired }),
    [type, campus, department, search, includeRetired]
  );

  const query = useQuery({
    queryKey: ['resources', filters],
    queryFn: ({ signal }) => fetchResources(filters, signal),
    placeholderData: keepPreviousData,
  });
  const data = query.data;

  const { options: campusOptions } = useCampuses({ allowFallback: false });
  const { departments } = useDepartments({ allowFallback: false });

  const profile = user?.profile;
  const ownDepartment = departments.find((item) => item.name === profile?.department)?.id;
  const ownCampus = campusOptions.find((option) => option.label === profile?.campus)?.value;
  // A head is held to their department; a supervisor to their campus as well.
  const fixedDepartment =
    role === 'Department Head' || role === 'Department Supervisor' ? (ownDepartment ? String(ownDepartment) : undefined) : undefined;
  const fixedCampus = role === 'Department Supervisor' ? ownCampus : undefined;
  const wholeSchool = role === 'Administrator';

  const departmentOptions = departments
    .filter((item) => wholeSchool || String(item.id) === fixedDepartment)
    .map((item) => ({ value: String(item.id), label: item.name }));
  const campusChoices = campusOptions.map((option) => ({ value: String(option.value), label: option.label }));

  const rows = data?.results ?? [];
  const summary = data?.summary;

  const exportRegister = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadText(`resource-register-${stamp}.csv`, buildRegisterCsv(rows));
  };

  return (
    <main className="admin-main-content admin-sla-page rr-page">
      <PageBanner
        title="Resource register"
        subtitle="Maintain the school's shared assets, venues and service capacity across campuses."
      />
      <PageBackButton onClick={() => navigate(backPath)} />

      <div className="rr-actions">
        <button type="button" className="rr-btn" onClick={exportRegister} disabled={rows.length === 0}>
          <Download size={15} aria-hidden="true" /> Export register
        </button>
        {data?.scope.can_create && (
          <button type="button" className="rr-btn rr-btn--primary" onClick={() => setAdding(true)}>
            <Plus size={15} aria-hidden="true" /> Add resource
          </button>
        )}
      </div>

      {notice && (
        <p className="rr-notice" role="status">
          <Check size={15} aria-hidden="true" /> {notice}
        </p>
      )}

      {summary && (
        <section aria-label="Summary">
          <StatGrid className="rr-summary">
          <StatCard
            label="Registered resources"
            value={summary.resources}
            subtitle="Across assets and services"
            icon={Boxes}
            tone="blue"
            testId="rr-stat-resources"
          />
          <StatCard
            label="Total units"
            value={summary.total}
            subtitle="Registered capacity and stock"
            icon={Layers}
            tone="purple"
            testId="rr-stat-total"
          />
          <StatCard
            label="Allocated units"
            value={summary.allocated}
            subtitle="Currently assigned or in use"
            icon={ArrowLeftRight}
            tone="amber"
            testId="rr-stat-allocated"
          />
          <StatCard
            label="Available units"
            value={summary.available}
            subtitle="Available before pending requests"
            icon={Check}
            tone="green"
            testId="rr-stat-available"
          />
        </StatGrid>
        </section>
      )}

      <section className="rr-filters" aria-label="Filters">
        <label className="rr-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={searchText}
            placeholder="Search by name, ID or place"
            aria-label="Search resources"
            onChange={(event) => setSearchText(event.target.value)}
          />
        </label>
        <label className="rr-select">
          <span className="rr-sr">Type</span>
          <select value={type} onChange={(event) => setType(event.target.value)} aria-label="Type">
            <option value="">All resources</option>
            {RESOURCE_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="rr-select">
          <span className="rr-sr">Campus</span>
          <select value={campus} onChange={(event) => setCampus(event.target.value)} aria-label="Campus">
            <option value="">All campuses</option>
            {campusChoices.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        {wholeSchool && (
          <label className="rr-select">
            <span className="rr-sr">Department</span>
            <select value={department} onChange={(event) => setDepartment(event.target.value)} aria-label="Department">
              <option value="">All departments</option>
              {departmentOptions.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="rr-check rr-check--inline">
          <input type="checkbox" checked={includeRetired} onChange={(event) => setIncludeRetired(event.target.checked)} />
          <span>Show retired</span>
        </label>
      </section>
      <p className="rr-hint">Availability excludes pending requests; approved allocations reduce available capacity.</p>

      {query.isLoading ? (
        <p className="rr-muted" role="status">
          Loading the register…
        </p>
      ) : query.isError && !data ? (
        <p className="rr-error" role="alert">
          We couldn&apos;t load the register.{' '}
          <button type="button" className="rr-link" onClick={() => query.refetch()}>
            Try again
          </button>
        </p>
      ) : rows.length === 0 ? (
        <p className="rr-muted">
          {type || campus || department || search
            ? 'No resources match these filters.'
            : 'Nothing is registered yet.'}
        </p>
      ) : (
        <div className="rr-grid" data-testid="resource-grid">
          {rows.map((row) => (
            <ResourceCard key={row.id} row={row} />
          ))}
        </div>
      )}

      <p className="rr-foot">
        Register each asset with an ID, campus, storage location, quantity and a history of every change.
      </p>

      {adding && (
        <AddResourceDialog
          departments={departmentOptions}
          campuses={campusChoices}
          fixedDepartment={fixedDepartment}
          fixedCampus={fixedCampus}
          onClose={() => setAdding(false)}
          onSave={async (payload) => {
            const created = await createResource(payload);
            await queryClient.invalidateQueries({ queryKey: ['resources'] });
            setAdding(false);
            setNotice(`Added ${created.code}: ${created.name}.`);
          }}
        />
      )}
    </main>
  );
};

export default ResourceRegister;
