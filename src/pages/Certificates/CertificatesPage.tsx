import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Award, FileSignature, Hourglass } from "lucide-react";
import { toApiError } from "../../api/client";
import {
  fetchCertificates,
  type CertificateFilters,
  type CertificateStatus,
  type CertificateSummary,
} from "../../api/certificates";
import { DashboardLayout } from "../../components/DashboardLayout";
import { PageBackButton } from "../../components/PageBackButton";
import { StatCard } from "../../components/StatCard/StatCard";
import { StatGrid } from "../../components/StatGrid/StatGrid";
import { useOptionalUser } from "../../context/UserContext";
import { dashboardPathForRole } from "../../api/sso";
import { useCampuses } from "../../hooks/useCatalogue";
import { statusWords } from "../Certificate/certificateInfo";
import "../Certificate/certificate.css";
import "../Bookings/Bookings.css";
import "../Issuance/Issuance.css";

const STATUS_CHOICES: { value: CertificateStatus; label: string }[] = [
  { value: "awaiting_officer", label: "Awaiting officer" },
  { value: "awaiting_supervisor", label: "Awaiting supervisor" },
  { value: "awaiting_head", label: "Awaiting head of department" },
  { value: "returned_for_changes", label: "Returned for changes" },
  { value: "approved", label: "Issued" },
];

/**
 * Completion certificates: the ones this person keeps, newest first. Officers
 * see their own work, supervisors and heads their department, administrators
 * the whole school; the list endpoint does that sifting, this page draws it.
 */
export const CertificatesPage: React.FC = () => {
  const navigate = useNavigate();
  const user = useOptionalUser();
  const role = user?.profile.role ?? "";

  const [status, setStatus] = useState<CertificateStatus | "">("");
  const [campus, setCampus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [awaitingOnly, setAwaitingOnly] = useState(false);

  const filters = useMemo<CertificateFilters>(
    () => ({ status, campus, from, to, awaiting: awaitingOnly }),
    [status, campus, from, to, awaitingOnly]
  );

  const query = useQuery({
    queryKey: ["certificates", filters],
    queryFn: ({ signal }) => fetchCertificates(filters, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });

  const { options: campusOptions } = useCampuses({ allowFallback: false });
  const data = query.data;
  const rows = useMemo(() => data?.results ?? [], [data]);

  const open = (row: CertificateSummary) => navigate(`/certificates/${row.certificate_no}`);

  const toneFor = (value: CertificateStatus) => {
    if (value === "approved") return "green";
    if (value === "awaiting_supervisor" || value === "awaiting_head") return "amber";
    if (value === "returned_for_changes") return "rose";
    return "blue";
  };

  const card = (row: CertificateSummary) => (
    <li
      key={row.certificate_no}
      className={`cert-row cert-row--${row.status}`}
      data-testid={`cert-row-${row.certificate_no}`}
    >
      <div className="cert-row__top">
        <button
          type="button"
          className="cert-row__no"
          onClick={() => open(row)}
        >
          {row.certificate_no}
        </button>
        <span className={`cert-chip cert-chip--${toneFor(row.status)}`}>{statusWords(row.status)}</span>
      </div>
      <p className="cert-row__request">{row.request_number}</p>
      <p className="cert-row__nature">{row.nature_of_work || "No work described yet"}</p>
      <dl className="cert-row__meta">
        <div>
          <dt>Campus</dt>
          <dd>{row.campus || "—"}</dd>
        </div>
        <div>
          <dt>Officer</dt>
          <dd>{row.officer_name || "—"}</dd>
        </div>
        <div>
          <dt>Completed</dt>
          <dd>{row.work_completed_at ? new Date(row.work_completed_at).toLocaleDateString() : "—"}</dd>
        </div>
      </dl>
      {(row.is_altered || row.reopened_after_approval) && (
        <p className="cert-row__flags">
          {row.is_altered && <span className="cert-flag cert-flag--altered">Altered</span>}
          {row.reopened_after_approval && (
            <span className="cert-flag cert-flag--reopened">Reopened</span>
          )}
        </p>
      )}
      <div className="cert-row__foot">
        <button type="button" className="bk-btn" onClick={() => open(row)}>
          {row.is_approved ? "View / Download" : "Open"}
        </button>
      </div>
    </li>
  );

  return (
    <DashboardLayout
      title="Certificates"
      hint="Open a certificate to check the work done, then sign it."
      actions={
        <PageBackButton onClick={() => navigate(dashboardPathForRole(role))} />
      }
    >

      <section aria-label="Summary">
        <StatGrid className="op-summary">
          <StatCard
            label="Awaiting my signature"
            value={data?.awaiting_my_signature ?? 0}
            subtitle="Certificates waiting for your pen"
            icon={FileSignature}
            tone="amber"
            onClick={() => setAwaitingOnly((current) => !current)}
            selected={awaitingOnly}
            testId="cert-stat-awaiting"
          />
          <StatCard
            label="On this list"
            value={data?.count ?? rows.length}
            subtitle="Matching the filters"
            icon={Hourglass}
            tone="blue"
          />
          <StatCard
            label="Approved"
            value={rows.filter((row) => row.is_approved).length}
            subtitle="Fully signed"
            icon={Award}
            tone="green"
          />
        </StatGrid>
      </section>

      <div className="op-filters">
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value as CertificateStatus | "")}
          aria-label="Status"
          data-testid="cert-filter-status"
        >
          <option value="">All statuses</option>
          {STATUS_CHOICES.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </select>
        <select
          value={campus}
          onChange={(event) => setCampus(event.target.value)}
          aria-label="Campus"
        >
          <option value="">All campuses</option>
          {campusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <label className="op-date">
          <span>From</span>
          <input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            aria-label="Completed from"
          />
        </label>
        <label className="op-date">
          <span>To</span>
          <input
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            aria-label="Completed to"
          />
        </label>
        <label className="op-check">
          <input
            type="checkbox"
            checked={awaitingOnly}
            onChange={(event) => setAwaitingOnly(event.target.checked)}
          />
          Waiting for me
        </label>
      </div>

      {query.isLoading ? (
        <p className="bk-muted" role="status">
          Loading the certificates…
        </p>
      ) : query.isError ? (
        <p className="bk-error" role="alert">
          {toApiError(query.error).message}{" "}
          <button type="button" className="bk-link" onClick={() => query.refetch()}>
            Try again
          </button>
        </p>
      ) : rows.length === 0 ? (
        <p className="bk-muted">No certificates match these filters yet.</p>
      ) : (
        <ul className="cert-list">{rows.map(card)}</ul>
      )}
    </DashboardLayout>
  );
};

export default CertificatesPage;
