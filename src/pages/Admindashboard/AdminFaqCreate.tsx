import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CircleHelp, Plus } from 'lucide-react';
import { NavMenuButton } from '../../components/NavMenuButton';
import './Admindashboard.css';

export const AdminFaqCreate: React.FC = () => {
  const navigate = useNavigate();

  return (
    <main className="admin-main-content admin-sla-page admin-faq-page">
      <header className="sla-page-header">
        <div className="nav-lead">
          <NavMenuButton />
          <div>
            <h1 className="admin-topbar-title">Add FAQ</h1>
            <p>Create a question and answer for the FAQ page.</p>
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
            <h2>FAQ details</h2>
            <p>Write a clear question and a helpful answer.</p>
          </div>
        </div>

        <form
          className="admin-faq-form"
          onSubmit={(event) => event.preventDefault()}
        >
          <label htmlFor="faq-question">Question</label>
          <input
            id="faq-question"
            name="question"
            type="text"
            placeholder="Enter the frequently asked question"
            required
          />

          <label htmlFor="faq-answer">Answer</label>
          <textarea
            id="faq-answer"
            name="answer"
            rows={6}
            placeholder="Enter the answer"
            required
          />

          <p className="admin-faq-endpoint-note" role="status">
            This draft will not be saved yet. FAQ saving will be available when
            the backend create endpoint is connected.
          </p>

          <div className="admin-faq-form-actions">
            <button
              type="button"
              className="admin-btn-secondary"
              onClick={() => navigate('/admin')}
            >
              Cancel
            </button>
            <button type="submit" className="admin-btn-primary" disabled>
              <Plus size={15} aria-hidden="true" />
              Save FAQ
            </button>
          </div>
        </form>
      </section>
    </main>
  );
};
