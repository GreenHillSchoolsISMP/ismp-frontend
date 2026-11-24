import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { toApiError } from '../../api/client';
import {
  createDepartment,
  createCategory,
  createService,
  createServiceCategory,
  createSubcategory,
  fetchServices,
  updateCategory,
  updateService,
  updateServiceCategory,
  updateSubcategory,
} from '../../api/ismp';
import type {
  CategoryDto,
  DepartmentPayload,
  ServiceCategoryDto,
  ServiceDto,
  SubcategoryDto,
} from '../../api/types';
import {
  queryKeys,
  useCategories,
  useDepartments,
  useServiceCategories,
  useSubcategories,
} from '../../hooks/useCatalogue';
import './AdminCatalogue.css';
import { PageBanner } from '../../components/PageBanner';

type TabKey = 'incidents' | 'services';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'incidents', label: 'Incident categories' },
  { key: 'services', label: 'Service categories' },
];

const PRIORITIES = ['P1', 'P2', 'P3', 'P4'];

/**
 * What the open editor is working on. `row` is only set when editing an
 * existing entry; without it the same form creates a new one.
 */
type Editor =
  | { kind: 'incident-category'; row?: CategoryDto }
  | { kind: 'subcategory'; category: CategoryDto; row?: SubcategoryDto }
  | { kind: 'service-category'; row?: ServiceCategoryDto }
  | { kind: 'service'; category: ServiceCategoryDto; row?: ServiceDto };

interface Draft {
  name: string;
  description: string;
  department: string;
  priority: string;
  sla: string;
  approvalPerson: string;
  fulfilmentTarget: string;
  requirements: string;
  eligibility: string;
  requiresPurchase: boolean;
}

const EMPTY_DRAFT: Draft = {
  name: '',
  description: '',
  department: '',
  priority: 'P3',
  sla: '',
  approvalPerson: '',
  fulfilmentTarget: '',
  requirements: '',
  eligibility: '',
  requiresPurchase: false,
};

const EMPTY_DEPARTMENT: DepartmentPayload = {
  name: '',
  short_name: '',
  description: '',
  tagline: '',
  about: '',
};

const EDITOR_LABELS: Record<Editor['kind'], string> = {
  'incident-category': 'incident title',
  subcategory: 'subcategory',
  'service-category': 'service category',
  service: 'service',
};

/**
 * Admin-only catalogue editor.
 *
 * Incident categories belong to a department and carry subcategories; service
 * categories are global and carry services. Everything listed here is read
 * from the API and written back with `POST` (new) or `PATCH` (edit).
 */
export const AdminCatalogue: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<TabKey>('incidents');
  const [departmentId, setDepartmentId] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [notice, setNotice] = useState('');
  const [addDepartmentOpen, setAddDepartmentOpen] = useState(false);
  const [departmentDraft, setDepartmentDraft] =
    useState<DepartmentPayload>(EMPTY_DEPARTMENT);
  const [departmentImage, setDepartmentImage] = useState<File | null>(null);
  const [departmentImagePreview, setDepartmentImagePreview] = useState('');

  useEffect(() => {
    if (!departmentImage) {
      setDepartmentImagePreview('');
      return;
    }
    const previewUrl = URL.createObjectURL(departmentImage);
    setDepartmentImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [departmentImage]);

  const { departments } = useDepartments({ allowFallback: false });
  const activeDepartmentId = departmentId || undefined;

  // Every id below travels back to the API, so the bundled catalogue is off:
  // its ids do not exist on the server.
  const categoriesQuery = useCategories(activeDepartmentId, {
    allowFallback: false,
  });
  const serviceCategoriesQuery = useServiceCategories(undefined, {
    allowFallback: false,
  });
  const subcategoriesQuery = useSubcategories(
    tab === 'incidents' && expandedId !== null ? expandedId : undefined,
    { allowFallback: false }
  );
  const allServicesQuery = useQuery({
    queryKey: queryKeys.services(),
    queryFn: () => fetchServices(),
    enabled: tab === 'services',
  });

  const categories = categoriesQuery.categories;
  const serviceCategories = serviceCategoriesQuery.serviceCategories;

  const servicesInCategory = useMemo(
    () =>
      (allServicesQuery.data ?? []).filter(
        (service) => service.category === expandedId
      ),
    [allServicesQuery.data, expandedId]
  );

  const invalidateCatalogue = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['categories'] }),
      queryClient.invalidateQueries({ queryKey: ['subcategories'] }),
      queryClient.invalidateQueries({ queryKey: ['department-subcategories'] }),
      queryClient.invalidateQueries({ queryKey: ['service-categories'] }),
      queryClient.invalidateQueries({ queryKey: ['services'] }),
    ]);

  const openEditor = (next: Editor, nextDraft: Draft) => {
    setNotice('');
    setSaveError('');
    setDraft(nextDraft);
    setEditor(next);
  };

  const closeEditor = useCallback(() => {
    setEditor(null);
    setSaveError('');
  }, []);

  const closeAddDepartment = useCallback(() => {
    setAddDepartmentOpen(false);
    setSaveError('');
    setDepartmentImage(null);
  }, []);

  const saveDepartment = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = {
      name: departmentDraft.name.trim(),
      short_name: departmentDraft.short_name.trim(),
      description: departmentDraft.description.trim(),
      tagline: departmentDraft.tagline.trim(),
      about: departmentDraft.about.trim(),
    };
    if (!payload.name || !payload.short_name) {
      setSaveError('Enter a department name and short name.');
      return;
    }

    setSaving(true);
    setSaveError('');
    setNotice('');
    try {
      const created = await createDepartment(payload, departmentImage ?? undefined);
      setDepartmentId(String(created.id));
      setTab('incidents');
      setDepartmentDraft(EMPTY_DEPARTMENT);
      setDepartmentImage(null);
      setAddDepartmentOpen(false);
      setNotice(
        `${created.name} added and selected. Use Incident categories to add its categories, subcategories, and incident titles, and Service categories to add its service request types.`
      );
      await queryClient.invalidateQueries({
        queryKey: queryKeys.departments,
      });
    } catch (error) {
      setSaveError(toApiError(error).message || 'Could not add this department.');
    } finally {
      setSaving(false);
    }
  };

  const openCreateCategory = () => {
    openEditor(
      { kind: 'incident-category' },
      { ...EMPTY_DRAFT, department: activeDepartmentId ?? '' }
    );
  };

  const openEditCategory = (row: CategoryDto) => {
    openEditor(
      { kind: 'incident-category', row },
      {
        ...EMPTY_DRAFT,
        name: row.name,
        description: row.description ?? '',
        department: String(row.department ?? activeDepartmentId ?? ''),
      }
    );
  };

  const openCreateSubcategory = (category: CategoryDto) => {
    openEditor({ kind: 'subcategory', category }, { ...EMPTY_DRAFT });
  };

  const openEditSubcategory = (category: CategoryDto, row: SubcategoryDto) => {
    openEditor(
      { kind: 'subcategory', category, row },
      {
        ...EMPTY_DRAFT,
        name: row.name,
        description: row.description ?? '',
        priority: row.priority || 'P3',
        sla: row.sla ?? '',
      }
    );
  };

  const openCreateServiceCategory = () => {
    openEditor({ kind: 'service-category' }, { ...EMPTY_DRAFT });
  };

  const openEditServiceCategory = (row: ServiceCategoryDto) => {
    openEditor(
      { kind: 'service-category', row },
      { ...EMPTY_DRAFT, name: row.name, description: row.description ?? '' }
    );
  };

  const openCreateService = (category: ServiceCategoryDto) => {
    openEditor(
      { kind: 'service', category },
      { ...EMPTY_DRAFT, department: activeDepartmentId ?? '' }
    );
  };

  const openEditService = (category: ServiceCategoryDto, row: ServiceDto) => {
    openEditor(
      { kind: 'service', category, row },
      {
        ...EMPTY_DRAFT,
        name: row.name,
        description: row.description ?? '',
        department: String(row.department ?? activeDepartmentId ?? ''),
        approvalPerson: row.approval_person ?? '',
        fulfilmentTarget: row.fulfilment_target ?? '',
        requirements: row.requirements ?? '',
        eligibility: row.eligibility ?? '',
        requiresPurchase: Boolean(row.requires_purchase),
      }
    );
  };

  const saveDraft = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editor) return;

    const name = draft.name.trim();
    if (!name) {
      setSaveError('Enter a name before saving.');
      return;
    }

    setSaving(true);
    setSaveError('');
    try {
      switch (editor.kind) {
        case 'incident-category': {
          const department = Number(
            editor.row ? draft.department : activeDepartmentId
          );
          if (!department) {
            throw new Error('Choose a department for this category.');
          }
          const payload = {
            name,
            description: draft.description.trim(),
            department,
          };
          if (editor.row) {
            await updateCategory(editor.row.id, payload);
          } else {
            await createCategory(payload);
          }
          break;
        }

        case 'subcategory': {
          const payload = {
            name,
            category: editor.category.id,
            priority: draft.priority,
            sla: draft.sla.trim(),
            description: draft.description.trim(),
          };
          if (editor.row) {
            await updateSubcategory(editor.row.id, payload);
          } else {
            await createSubcategory(payload);
          }
          setExpandedId(editor.category.id);
          break;
        }

        case 'service-category': {
          const payload = { name, description: draft.description.trim() };
          if (editor.row) {
            await updateServiceCategory(editor.row.id, payload);
          } else {
            await createServiceCategory(payload);
          }
          break;
        }

        case 'service': {
          const department = Number(draft.department);
          if (!department) {
            throw new Error('Choose a department for this service.');
          }
          const payload = {
            name,
            description: draft.description.trim(),
            category: editor.category.id,
            department,
            approval_person: draft.approvalPerson.trim(),
            fulfilment_target: draft.fulfilmentTarget.trim(),
            requirements: draft.requirements.trim(),
            eligibility: draft.eligibility.trim(),
            requires_purchase: draft.requiresPurchase,
          };
          if (editor.row) {
            await updateService(editor.row.id, payload);
          } else {
            await createService(payload);
          }
          setExpandedId(editor.category.id);
          break;
        }
      }

      await invalidateCatalogue();
      setNotice(
        `${EDITOR_LABELS[editor.kind]} ${editor.row ? 'updated' : 'added'}.`
      );
      setEditor(null);
    } catch (error) {
      setSaveError(toApiError(error).message);
    } finally {
      setSaving(false);
    }
  };

  const updateDraft = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const editing = Boolean(editor?.row);

  return (
    <main className="catalogue-page">
      <PageBanner
        title="Catalogue management"
        subtitle="Add or edit the incident and service categories staff choose from, and the entries underneath them."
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
                setExpandedId(null);
                setNotice('');
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="catalogue-btn catalogue-btn--primary"
          onClick={() => {
            setDepartmentDraft(EMPTY_DEPARTMENT);
            setDepartmentImage(null);
            setSaveError('');
            setAddDepartmentOpen(true);
          }}
        >
          <Plus size={16} aria-hidden="true" />
          Add department
        </button>
      </div>

      {notice && (
        <p className="catalogue-notice" role="status">
          {notice}
        </p>
      )}

      <section
        className="catalogue-panel"
        id="catalogue-panel"
        role="tabpanel"
        aria-labelledby={`catalogue-tab-${tab}`}
      >
        {tab === 'incidents' ? (
          <>
            <div className="catalogue-toolbar">
              <label className="catalogue-field">
                <span>Department</span>
                <select
                  value={activeDepartmentId ?? ''}
                  onChange={(event) => {
                    setDepartmentId(event.target.value);
                    setExpandedId(null);
                  }}
                >
                  <option value="">
                    {departments.length === 0 ? 'Loading departments...' : 'Select a department'}
                  </option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="catalogue-btn catalogue-btn--primary"
                onClick={openCreateCategory}
                disabled={!activeDepartmentId}
              >
                <Plus size={16} aria-hidden="true" />
                Add a category
              </button>
            </div>

            {!activeDepartmentId ? (
              <p className="catalogue-muted">
                Select a department to view its incident categories.
              </p>
            ) : categoriesQuery.isLoading ? (
              <p className="catalogue-muted">Loading categories…</p>
            ) : categoriesQuery.isError ? (
              <p className="catalogue-error" role="alert">
                We couldn&apos;t load the categories for this department.
              </p>
            ) : categories.length === 0 ? (
              <p className="catalogue-muted">
                No incident categories yet. Add the first one.
              </p>
            ) : (
              <ul className="catalogue-list">
                {categories.map((category) => {
                  const isOpen = expandedId === category.id;
                  return (
                    <li key={category.id} className="catalogue-item">
                      <div className="catalogue-item__head">
                        <button
                          type="button"
                          className="catalogue-item__toggle"
                          aria-expanded={isOpen}
                          onClick={() =>
                            setExpandedId(isOpen ? null : category.id)
                          }
                        >
                          <span className="catalogue-item__name">
                            {category.name}
                          </span>
                          {category.description && (
                            <span className="catalogue-item__desc">
                              {category.description}
                            </span>
                          )}
                        </button>
                        <div className="catalogue-item__actions">
                          <button
                            type="button"
                            className="catalogue-btn catalogue-btn--ghost"
                            onClick={() => openEditCategory(category)}
                          >
                            Edit category
                          </button>
                          <button
                            type="button"
                            className="catalogue-btn catalogue-btn--ghost"
                            onClick={() => openCreateSubcategory(category)}
                          >
                            Add subcategory
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="catalogue-subs">
                          {subcategoriesQuery.isLoading ? (
                            <p className="catalogue-muted">
                              Loading subcategories…
                            </p>
                          ) : subcategoriesQuery.isError ? (
                            <p className="catalogue-error" role="alert">
                              We couldn&apos;t load the subcategories.
                            </p>
                          ) : subcategoriesQuery.subcategories.length === 0 ? (
                            <p className="catalogue-muted">
                              No subcategories yet.
                            </p>
                          ) : (
                            <ul className="catalogue-sublist">
                              {subcategoriesQuery.subcategories.map((item) => (
                                <li key={item.id}>
                                  <span className="catalogue-sublist__name">
                                    {item.name}
                                  </span>
                                  <span className="catalogue-badge">
                                    {item.priority}
                                  </span>
                                  {item.sla && (
                                    <span className="catalogue-sublist__meta">
                                      {item.sla}
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    className="catalogue-btn catalogue-btn--ghost"
                                    onClick={() =>
                                      openEditSubcategory(category, item)
                                    }
                                  >
                                    Edit subcategory
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        ) : (
          <>
            <div className="catalogue-toolbar">
              <p className="catalogue-toolbar__hint">
                Service categories group the services staff can request.
              </p>
              <button
                type="button"
                className="catalogue-btn catalogue-btn--primary"
                onClick={openCreateServiceCategory}
              >
                New service category
              </button>
            </div>

            {serviceCategoriesQuery.isLoading ? (
              <p className="catalogue-muted">Loading service categories…</p>
            ) : serviceCategoriesQuery.isError ? (
              <p className="catalogue-error" role="alert">
                We couldn&apos;t load the service categories.
              </p>
            ) : serviceCategories.length === 0 ? (
              <p className="catalogue-muted">
                No service categories yet. Add the first one.
              </p>
            ) : (
              <ul className="catalogue-list">
                {serviceCategories.map((category) => {
                  const isOpen = expandedId === category.id;
                  return (
                    <li key={category.id} className="catalogue-item">
                      <div className="catalogue-item__head">
                        <button
                          type="button"
                          className="catalogue-item__toggle"
                          aria-expanded={isOpen}
                          onClick={() =>
                            setExpandedId(isOpen ? null : category.id)
                          }
                        >
                          <span className="catalogue-item__name">
                            {category.name}
                          </span>
                          {category.description && (
                            <span className="catalogue-item__desc">
                              {category.description}
                            </span>
                          )}
                        </button>
                        <div className="catalogue-item__actions">
                          <button
                            type="button"
                            className="catalogue-btn catalogue-btn--ghost"
                            onClick={() => openEditServiceCategory(category)}
                          >
                            Edit category
                          </button>
                          <button
                            type="button"
                            className="catalogue-btn catalogue-btn--ghost"
                            onClick={() => openCreateService(category)}
                          >
                            Add service
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="catalogue-subs">
                          {allServicesQuery.isLoading ? (
                            <p className="catalogue-muted">Loading services…</p>
                          ) : allServicesQuery.isError ? (
                            <p className="catalogue-error" role="alert">
                              We couldn&apos;t load the services.
                            </p>
                          ) : servicesInCategory.length === 0 ? (
                            <p className="catalogue-muted">
                              No services in this category yet.
                            </p>
                          ) : (
                            <ul className="catalogue-sublist">
                              {servicesInCategory.map((item) => (
                                <li key={item.id}>
                                  <span className="catalogue-sublist__name">
                                    {item.name}
                                  </span>
                                  {item.department_name && (
                                    <span className="catalogue-badge catalogue-badge--soft">
                                      {item.department_name}
                                    </span>
                                  )}
                                  {item.fulfilment_target && (
                                    <span className="catalogue-sublist__meta">
                                      {item.fulfilment_target}
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    className="catalogue-btn catalogue-btn--ghost"
                                    onClick={() =>
                                      openEditService(category, item)
                                    }
                                  >
                                    Edit service
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </section>

      <Modal
        open={addDepartmentOpen}
        onClose={closeAddDepartment}
        title="Add department"
        panelClassName="catalogue-department-modal"
        footer={
          <div className="catalogue-form__actions">
            <button
              type="button"
              className="catalogue-btn"
              onClick={closeAddDepartment}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="catalogue-department-form"
              className="catalogue-btn catalogue-btn--primary"
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Add department'}
            </button>
          </div>
        }
      >
        <form
          id="catalogue-department-form"
          className="catalogue-form"
          onSubmit={saveDepartment}
        >
          <p className="catalogue-form__parent">
            After adding the department, it will be selected automatically. Use
            Incident categories to add categories and subcategories, then use
            Service categories to add service request types.
          </p>
          <label className="catalogue-form__field">
            <span>Department name</span>
            <input
              type="text"
              required
              value={departmentDraft.name}
              onChange={(event) =>
                setDepartmentDraft((current) => ({
                  ...current,
                  name: event.target.value,
                }))
              }
            />
          </label>
          <label className="catalogue-form__field">
            <span>Short name</span>
            <input
              type="text"
              required
              value={departmentDraft.short_name}
              onChange={(event) =>
                setDepartmentDraft((current) => ({
                  ...current,
                  short_name: event.target.value,
                }))
              }
            />
          </label>
          <label className="catalogue-form__field">
            <span>Description</span>
            <textarea
              rows={2}
              value={departmentDraft.description}
              onChange={(event) =>
                setDepartmentDraft((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
            />
          </label>
          <label className="catalogue-form__field">
            <span>Home page tagline</span>
            <input
              type="text"
              value={departmentDraft.tagline}
              onChange={(event) =>
                setDepartmentDraft((current) => ({
                  ...current,
                  tagline: event.target.value,
                }))
              }
            />
          </label>
          <label className="catalogue-form__field">
            <span>About this department</span>
            <textarea
              rows={3}
              value={departmentDraft.about}
              onChange={(event) =>
                setDepartmentDraft((current) => ({
                  ...current,
                  about: event.target.value,
                }))
              }
            />
          </label>
          <label className="catalogue-form__field">
            <span>Department image (optional)</span>
            <input
              type="file"
              accept="image/*"
              onChange={(event) =>
                setDepartmentImage(event.currentTarget.files?.[0] ?? null)
              }
            />
          </label>
          {departmentImagePreview && (
            <div className="catalogue-department-image-preview">
              <img src={departmentImagePreview} alt="Department image preview" />
              <span>{departmentImage?.name}</span>
            </div>
          )}
          {saveError && (
            <p className="catalogue-error" role="alert">
              {saveError}
            </p>
          )}
        </form>
      </Modal>

      <Modal
        open={editor !== null}
        onClose={closeEditor}
        title={
          editor
            ? `${editing ? 'Edit' : 'Add'} ${EDITOR_LABELS[editor.kind]}`
            : 'Catalogue'
        }
        footer={
          editor ? (
            <div className="catalogue-form__actions">
              <button
                type="button"
                className="catalogue-btn"
                onClick={closeEditor}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="catalogue-editor-form"
                className="catalogue-btn catalogue-btn--primary"
                disabled={saving}
              >
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Add'}
              </button>
            </div>
          ) : undefined
        }
      >
        <form
          id="catalogue-editor-form"
          className="catalogue-form"
          onSubmit={saveDraft}
        >
          <label className="catalogue-form__field">
            <span>Name</span>
            <input
              type="text"
              required
              value={draft.name}
              onChange={(event) => updateDraft('name', event.target.value)}
            />
          </label>

          <label className="catalogue-form__field">
            <span>Description</span>
            <textarea
              rows={2}
              value={draft.description}
              onChange={(event) =>
                updateDraft('description', event.target.value)
              }
            />
          </label>

          {editor?.kind === 'incident-category' && !editor.row && (
            <p className="catalogue-form__parent">
              Department:{' '}
              <strong>
                {departments.find((department) =>
                  String(department.id) === String(activeDepartmentId)
                )?.name ?? 'Selected department'}
              </strong>
            </p>
          )}

          {editor &&
            ((editor.kind === 'incident-category' && Boolean(editor.row)) ||
              editor.kind === 'service') && (
              <label className="catalogue-form__field">
                <span>Department</span>
                <select
                  value={draft.department}
                  onChange={(event) =>
                    updateDraft('department', event.target.value)
                  }
                >
                  <option value="">Select a department</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

          {editor?.kind === 'subcategory' && (
            <div className="catalogue-form__row">
              <label className="catalogue-form__field">
                <span>Priority</span>
                <select
                  value={draft.priority}
                  onChange={(event) =>
                    updateDraft('priority', event.target.value)
                  }
                >
                  {PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
              </label>

              <label className="catalogue-form__field">
                <span>SLA</span>
                <input
                  type="text"
                  value={draft.sla}
                  placeholder="e.g. 2-4 hours"
                  onChange={(event) => updateDraft('sla', event.target.value)}
                />
              </label>
            </div>
          )}

          {editor?.kind === 'service' && (
            <>
              <div className="catalogue-form__row">
                <label className="catalogue-form__field">
                  <span>Approval person</span>
                  <input
                    type="text"
                    value={draft.approvalPerson}
                    onChange={(event) =>
                      updateDraft('approvalPerson', event.target.value)
                    }
                  />
                </label>

                <label className="catalogue-form__field">
                  <span>Fulfilment target</span>
                  <input
                    type="text"
                    value={draft.fulfilmentTarget}
                    placeholder="e.g. 3 working days"
                    onChange={(event) =>
                      updateDraft('fulfilmentTarget', event.target.value)
                    }
                  />
                </label>
              </div>

              <label className="catalogue-form__field">
                <span>Requirements</span>
                <input
                  type="text"
                  value={draft.requirements}
                  onChange={(event) =>
                    updateDraft('requirements', event.target.value)
                  }
                />
              </label>

              <label className="catalogue-form__field">
                <span>Eligibility</span>
                <input
                  type="text"
                  value={draft.eligibility}
                  onChange={(event) =>
                    updateDraft('eligibility', event.target.value)
                  }
                />
              </label>

              <label className="catalogue-form__checkbox">
                <input
                  type="checkbox"
                  checked={draft.requiresPurchase}
                  onChange={(event) =>
                    updateDraft('requiresPurchase', event.target.checked)
                  }
                />
                <span>Requires a purchase</span>
              </label>
            </>
          )}

          {(editor?.kind === 'subcategory' || editor?.kind === 'service') && (
            <p className="catalogue-form__parent">
              Parent: <strong>{editor.category.name}</strong>
            </p>
          )}

          {saveError && (
            <p className="catalogue-error" role="alert">
              {saveError}
            </p>
          )}
        </form>
      </Modal>
    </main>
  );
};

export default AdminCatalogue;
