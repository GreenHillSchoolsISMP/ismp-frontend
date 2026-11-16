import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CircleHelp, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  createGeneralFaq,
  deleteGeneralFaq,
  fetchAdminFaq,
  fetchDepartments,
  fetchPopularFaqs,
  updateGeneralFaq,
} from '../../api/ismp';
import { toApiError } from '../../api/client';
import type { DepartmentDto, GeneralFaqDto } from '../../api/types';
import { Modal } from '../../components/Modal';
import { NavMenuButton } from '../../components/NavMenuButton';
import './Admindashboard.css';

export const AdminFaqManagement: React.FC = () => {
  const navigate = useNavigate();
  const [departments, setDepartments] = useState<DepartmentDto[]>([]);
  const [departmentLoading, setDepartmentLoading] = useState(true);
  const [departmentError, setDepartmentError] = useState('');
  const [departmentLoadAttempt, setDepartmentLoadAttempt] = useState(0);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState('');
  const [faqs, setFaqs] = useState<GeneralFaqDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [newQuestion, setNewQuestion] = useState('');
  const [newAnswer, setNewAnswer] = useState('');
  const [editing, setEditing] = useState<GeneralFaqDto | null>(null);
  const [editQuestion, setEditQuestion] = useState('');
  const [editAnswer, setEditAnswer] = useState('');
  const [deleting, setDeleting] = useState<GeneralFaqDto | null>(null);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    let active = true;
    setDepartmentLoading(true);
    setDepartmentError('');

    fetchDepartments()
      .then((results) => {
        if (active) setDepartments(results);
      })
      .catch((error: unknown) => {
        if (active) setDepartmentError(toApiError(error).message);
      })
      .finally(() => {
        if (active) setDepartmentLoading(false);
      });

    return () => {
      active = false;
    };
  }, [departmentLoadAttempt]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');

    fetchPopularFaqs()
      .then((general) => {
        if (!active) return;
        setFaqs(general);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError(toApiError(error).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadAttempt]);

  const refreshFaqs = () => setLoadAttempt((attempt) => attempt + 1);

  const createFaq = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const question = newQuestion.trim();
    const answer = newAnswer.trim();
    const department = departments.find(
      (item) => String(item.id) === selectedDepartmentId
    );
    if (!department) {
      setActionError('Select a category before adding an FAQ.');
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
      await createGeneralFaq({ question, answer, department: department.id });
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

  const openEditor = async (faq: GeneralFaqDto) => {
    setEditingId(faq.id);
    setActionError('');
    setSuccessMessage('');
    try {
      const details = await fetchAdminFaq(faq.id);
      setEditing(details);
      setEditQuestion(details.question);
      setEditAnswer(details.answer);
    } catch (error) {
      setActionError(toApiError(error).message);
    } finally {
      setEditingId(null);
    }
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
    setSuccessMessage('');
    try {
      await updateGeneralFaq(editing.id, {
        question,
        answer,
      });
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
    setSuccessMessage('');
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
            <p>Add, review, edit, or remove frequently asked questions.</p>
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
            <p>Write a clear question and a helpful answer.</p>
          </div>
        </div>

        <form
          className="admin-faq-form"
          onSubmit={createFaq}
        >
          <label htmlFor="faq-department">Category</label>
          <select
            id="faq-department"
            value={selectedDepartmentId}
            onChange={(event) =>
              setSelectedDepartmentId(event.currentTarget.value)
            }
            disabled={departmentLoading || departments.length === 0 || saving}
            required
          >
            <option value="">
              {departmentLoading ? 'Loading categories…' : 'Select a category'}
            </option>
            {departments.map((department) => (
              <option value={department.id} key={department.id}>
                {department.name}
              </option>
            ))}
          </select>
          {departmentError && (
            <div className="admin-faq-list-message" role="alert">
              <p>Categories could not be loaded: {departmentError}</p>
              <button
                type="button"
                className="admin-btn-secondary"
                onClick={() =>
                  setDepartmentLoadAttempt((attempt) => attempt + 1)
                }
              >
                Try again
              </button>
            </div>
          )}
          {!departmentLoading &&
            !departmentError &&
            departments.length === 0 && (
              <p className="admin-faq-list-message" role="status">
                No categories are available.
              </p>
            )}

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
            <button type="submit" className="admin-btn-primary" disabled={saving}>
              <Plus size={15} aria-hidden="true" />
              {saving ? 'Saving…' : 'Save FAQ'}
            </button>
          </div>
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
          <h2>Existing General FAQs</h2>
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={refreshFaqs}
            disabled={loading}
          >
            <RefreshCw size={14} aria-hidden="true" />
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>

        {loading ? (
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
          <p className="admin-faq-list-message">No FAQs are available.</p>
        ) : (
          <ul className="admin-faq-list">
            {faqs.map((faq) => (
              <li className="admin-faq-list-item" key={faq.id}>
                <div className="admin-faq-list-copy">
                  <span className="admin-faq-category">General FAQ</span>
                  <h3>{faq.question}</h3>
                  <p>{faq.answer}</p>
                </div>
                <div className="admin-faq-item-actions">
                  <button
                    type="button"
                    className="admin-btn-secondary"
                    onClick={() => openEditor(faq)}
                    disabled={saving || editingId === faq.id}
                    aria-label={`Edit ${faq.question}`}
                  >
                    <Pencil size={14} aria-hidden="true" />
                    {editingId === faq.id ? 'Loading…' : 'Edit'}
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
            <p className="admin-faq-modal-category">General FAQ</p>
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
