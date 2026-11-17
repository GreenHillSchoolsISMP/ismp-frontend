import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CircleHelp, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  createDepartmentFaq,
  deleteGeneralFaq,
  fetchDepartmentFaqsForAdmin,
  updateGeneralFaq,
} from '../../api/ismp';
import type { DepartmentFaqDto } from '../../api/ismp';
import { toApiError } from '../../api/client';
import { useDepartments } from '../../hooks/useCatalogue';
import { Modal } from '../../components/Modal';
import { NavMenuButton } from '../../components/NavMenuButton';
import './Admindashboard.css';

export const AdminFaqManagement: React.FC = () => {
  const navigate = useNavigate();
  const { departments } = useDepartments({ allowFallback: false });

  const [departmentId, setDepartmentId] = useState('');
  const [faqs, setFaqs] = useState<DepartmentFaqDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [newQuestion, setNewQuestion] = useState('');
  const [newAnswer, setNewAnswer] = useState('');
  const [editing, setEditing] = useState<DepartmentFaqDto | null>(null);
  const [editQuestion, setEditQuestion] = useState('');
  const [editAnswer, setEditAnswer] = useState('');
  const [deleting, setDeleting] = useState<DepartmentFaqDto | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const selectedId = Number(departmentId);
  const selectedName =
    departments.find((d) => String(d.id) === departmentId)?.name ?? '';

  useEffect(() => {
    if (!selectedId) {
      setFaqs([]);
      return;
    }
    let active = true;
    setLoading(true);
    setLoadError('');
    fetchDepartmentFaqsForAdmin(selectedId)
      .then((rows) => {
        if (active) setFaqs(rows);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(toApiError(error).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId, loadAttempt]);

  const refreshFaqs = () => setLoadAttempt((attempt) => attempt + 1);

  const createFaq = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const question = newQuestion.trim();
    const answer = newAnswer.trim();
    if (!selectedId) {
      setActionError('Choose a department first.');
      return;
    }
    if (!question || !answer) {
      setActionError('Enter both a question and an answer.');
      return;
    }
    setSaving(true);
    setActionError('');
    setSuccessMessage('');
    try {
      await createDepartmentFaq({ department: selectedId, question, answer });
      setNewQuestion('');
      setNewAnswer('');
      setSuccessMessage('FAQ added.');
      refreshFaqs();
    } catch (error) {
      setActionError(toApiError(error).message);
    } finally {
      setSaving(false);
    }
  };

  const openEditor = (faq: DepartmentFaqDto) => {
    setActionError('');
    setSuccessMessage('');
    setEditing(faq);
    setEditQuestion(faq.question);
    setEditAnswer(faq.answer);
  };

  const updateFaq = async () => {
    if (!editing) return;
    const question = editQuestion.trim();
    const answer = editAnswer.trim();
    if (!question || !answer) {
      setActionError('Enter both a question and an answer.');
      return;
    }
    setSaving(true);
    setActionError('');
    try {
      await updateGeneralFaq(editing.id, { question, answer });
      setEditing(null);
      setSuccessMessage('FAQ updated.');
      refreshFaqs();
    } catch (error) {
      setActionError(toApiError(error).message);
    } finally {
      setSaving(false);
    }
  };

  const removeFaq = async () => {
    if (!deleting) return;
    setSaving(true);
    setActionError('');
    try {
      await deleteGeneralFaq(deleting.id);
      setDeleting(null);
      setSuccessMessage('FAQ deleted.');
      refreshFaqs();
    } catch (error) {
      setActionError(toApiError(error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="admin-main-content admin-sla-page admin-faq-page">
      <header className="sla-page-header">
        <div className="nav-lead">
          <NavMenuButton />
          <div>
            <h1 className="admin-topbar-title">Manage FAQs</h1>
            <p>Pick a department, then add, edit, or remove its questions.</p>
          </div>
        </div>
        <button
          type="button"
          className="admin-btn-secondary"
          onClick={() => navigate('/admin')}
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to dashboard
        </button>
      </header>

      <section className="admin-section-card admin-faq-form-card">
        <div className="admin-faq-form-heading">
          <span className="admin-faq-icon" aria-hidden="true">
            <CircleHelp size={20} />
          </span>
          <div>
            <h2>Add a new FAQ</h2>
            <p>Choose the department, then write the question and answer.</p>
          </div>
        </div>

        <form className="admin-faq-form" onSubmit={createFaq}>
          <label htmlFor="faq-department">Department</label>
          <select
            id="faq-department"
            value={departmentId}
            onChange={(event) => {
              setDepartmentId(event.currentTarget.value);
              setActionError('');
              setSuccessMessage('');
            }}
          >
            <option value="">Select a department</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>

          {selectedId > 0 && (
            <>
              <label htmlFor="faq-question">Question</label>
              <input
                id="faq-question"
                name="question"
                type="text"
                value={newQuestion}
                onChange={(event) => setNewQuestion(event.currentTarget.value)}
                placeholder="Enter the frequently asked question"
                required
              />

              <label htmlFor="faq-answer">Answer</label>
              <textarea
                id="faq-answer"
                name="answer"
                rows={5}
                value={newAnswer}
                onChange={(event) => setNewAnswer(event.currentTarget.value)}
                placeholder="Enter the answer"
                required
              />

              <div className="admin-faq-form-actions">
                <button
                  type="submit"
                  className="admin-btn-primary"
                  disabled={saving}
                >
                  <Plus size={15} aria-hidden="true" />
                  {saving ? 'Saving…' : 'Save FAQ'}
                </button>
              </div>
            </>
          )}
        </form>
      </section>

      {actionError && !editing && !deleting && (
        <p className="admin-faq-action-message is-error" role="alert">
          {actionError}
        </p>
      )}
      {successMessage && (
        <p className="admin-faq-action-message is-success" role="status">
          {successMessage}
        </p>
      )}

      <section className="admin-section-card admin-faq-list-card">
        <div className="admin-faq-list-header">
          <h2>
            {selectedName ? `${selectedName} FAQs` : 'Department FAQs'}
          </h2>
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={refreshFaqs}
            disabled={loading || !selectedId}
          >
            <RefreshCw size={14} aria-hidden="true" />
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>

        {!selectedId ? (
          <p className="admin-faq-list-message">
            Select a department to see its FAQs.
          </p>
        ) : loading ? (
          <p className="admin-faq-list-message" role="status">
            Loading FAQs…
          </p>
        ) : loadError ? (
          <div className="admin-faq-list-message" role="alert">
            <p>FAQs could not be loaded: {loadError}</p>
            <button
              type="button"
              className="admin-btn-secondary"
              onClick={refreshFaqs}
            >
              Try again
            </button>
          </div>
        ) : faqs.length === 0 ? (
          <p className="admin-faq-list-message">
            This department has no FAQs yet.
          </p>
        ) : (
          <ul className="admin-faq-list">
            {faqs.map((faq) => (
              <li className="admin-faq-list-item" key={faq.id}>
                <div className="admin-faq-list-copy">
                  <span className="admin-faq-category">
                    {faq.department_name}
                  </span>
                  <h3>{faq.question}</h3>
                  <p>{faq.answer}</p>
                </div>
                <div className="admin-faq-item-actions">
                  <button
                    type="button"
                    className="admin-btn-secondary"
                    onClick={() => openEditor(faq)}
                    disabled={saving}
                    aria-label={`Edit ${faq.question}`}
                  >
                    <Pencil size={14} aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="admin-btn-secondary admin-faq-delete-button"
                    onClick={() => setDeleting(faq)}
                    disabled={saving}
                    aria-label={`Delete ${faq.question}`}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Edit FAQ"
      >
        {editing && (
          <>
            <p className="admin-faq-modal-category">{editing.department_name}</p>
            <form
              className="admin-faq-form"
              onSubmit={(event) => event.preventDefault()}
            >
              <label htmlFor="edit-faq-question">Question</label>
              <input
                id="edit-faq-question"
                value={editQuestion}
                onChange={(event) => setEditQuestion(event.currentTarget.value)}
                disabled={saving}
                required
              />
              <label htmlFor="edit-faq-answer">Answer</label>
              <textarea
                id="edit-faq-answer"
                rows={5}
                value={editAnswer}
                onChange={(event) => setEditAnswer(event.currentTarget.value)}
                disabled={saving}
                required
              />
            </form>
          </>
        )}
        {actionError && (
          <p className="admin-faq-action-message is-error" role="alert">
            {actionError}
          </p>
        )}
        <div className="admin-faq-form-actions">
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={() => setEditing(null)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="admin-btn-primary"
            onClick={updateFaq}
            disabled={saving}
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete FAQ"
      >
        {deleting && (
          <div className="admin-faq-delete-confirm">
            <p>
              Delete <strong>{deleting.question}</strong>?
            </p>
          </div>
        )}
        {actionError && (
          <p className="admin-faq-action-message is-error" role="alert">
            {actionError}
          </p>
        )}
        <div className="admin-faq-form-actions">
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={() => setDeleting(null)}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="button"
            className="admin-btn-primary admin-faq-delete-button"
            onClick={removeFaq}
            disabled={saving}
          >
            {saving ? 'Deleting…' : 'Delete FAQ'}
          </button>
        </div>
      </Modal>
    </main>
  );
};