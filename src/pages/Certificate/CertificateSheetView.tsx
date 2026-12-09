import { resolveApiUrl } from "../../api/ismp";
import { CREST_IMAGE } from "../PublicReport/publicAssets";
import {
  SIGNATURE_SLOTS,
  formatDay,
  formatStamp,
  isApproved,
  reviewResultWords,
  signatureFor,
  statusBadge,
  verifyUrl,
  type CertificateSheet,
} from "./certificateInfo";
import { useQrDataUrl } from "./useQrDataUrl";
import type { CertificateSignature } from "../../api/certificates";
import "./certificate.css";

/**
 * The signature box's second line: the role the signer really holds.
 *
 * The API always sends `signed_as` now, so an Administrator who signed in
 * place of the supervisor is named as one. Only a record saved before that
 * field existed falls back to the box's own caption.
 */
function signerRole(signature: CertificateSignature, fallback: string): string {
  const label = signature.label ?? "";
  const afterColon = label.includes(":") ? label.slice(label.indexOf(":") + 1) : label;
  return (signature.signed_as || afterColon || fallback).trim();
}

function QrBlock({
  label,
  target,
  testId,
}: {
  label: string;
  target: string;
  testId: string;
}) {
  const picture = useQrDataUrl(target);
  return (
    <figure className="cert-qr" data-testid={testId} data-target={target} title={target}>
      {picture ? (
        <img className="cert-qr__image" src={picture} alt={label} />
      ) : (
        <span className="cert-qr__gap" aria-hidden="true" />
      )}
      <figcaption>
        <span className="cert-qr__label">{label}</span>
        <span className="cert-qr__target">{target}</span>
      </figcaption>
    </figure>
  );
}

function Detail({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="cert-pair">
      <dt>{term}</dt>
      <dd>{children || "—"}</dd>
    </div>
  );
}

/**
 * The certificate itself: one sheet, drawn the same way for the staff page and
 * for the page behind the public link. It is also the part that is printed, so
 * everything it needs must be inside it.
 */
export function CertificateSheetView({ sheet }: { sheet: CertificateSheet }) {
  const badge = statusBadge(sheet);
  const approved = isApproved(sheet);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const photos = sheet.photoCount;
  const service = sheet.service;
  const review = sheet.review;

  return (
    <article className="cert-sheet" data-testid="certificate-sheet" aria-label="Service completion certificate">
      <img className="cert-sheet__watermark" src={CREST_IMAGE} alt="" aria-hidden="true" />

      <header className="cert-sheet__head">
        <img className="cert-sheet__crest" src={CREST_IMAGE} alt="" aria-hidden="true" />
        <div className="cert-sheet__titles">
          <p className="cert-sheet__eyebrow">GreenHill Schools · ISMP</p>
          <h1 className="cert-sheet__title">Service Completion Certificate</h1>
        </div>
        <div className="cert-sheet__ident">
          <p className="cert-sheet__number" data-testid="certificate-number">
            {sheet.certificateNo}
          </p>
          <span className={`cert-chip cert-chip--${badge.tone}`} data-testid="certificate-status">
            {badge.text}
          </span>
        </div>
      </header>

      {sheet.altered && (
        <p className="cert-alert cert-alert--altered" role="alert" data-testid="certificate-altered">
          This certificate has been altered since it was signed
        </p>
      )}
      {sheet.reopenedAfterApproval && (
        <p className="cert-alert cert-alert--reopened" data-testid="certificate-reopened">
          Ticket reopened after approval
        </p>
      )}

      <section className="cert-section" aria-labelledby="cert-details">
        <h2 className="cert-section__title" id="cert-details">
          <span className="cert-section__step">1</span> Service details
        </h2>
        <dl className="cert-pairs">
          <Detail term="Request number">{sheet.requestNumber}</Detail>
          <Detail term="Department">{service.department}</Detail>
          <Detail term="Campus and location">
            {[service.campus, service.location].filter(Boolean).join(" · ")}
          </Detail>
          <Detail term="Nature of work">{service.nature_of_work}</Detail>
          <Detail term="Requested by">{service.requested_by}</Detail>
          <Detail term="Requested on">{formatStamp(service.requested_on)}</Detail>
          <Detail term="Work started">{formatStamp(service.work_started_at)}</Detail>
          <Detail term="Work completed">{formatStamp(service.work_completed_at)}</Detail>
        </dl>
      </section>

      <section className="cert-section" aria-labelledby="cert-work">
        <h2 className="cert-section__title" id="cert-work">
          <span className="cert-section__step">2</span> Work done
        </h2>
        <div className={`cert-work${photos > 0 ? "" : " cert-work--wide"}`}>
          <table className="cert-table">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Work carried out</th>
                <th scope="col">Quantity</th>
              </tr>
            </thead>
            <tbody>
              {sheet.workDone.length === 0 ? (
                <tr>
                  <td colSpan={3} className="cert-table__empty">
                    No work has been recorded yet.
                  </td>
                </tr>
              ) : (
                sheet.workDone.map((row, index) => (
                  <tr key={`${row.description}-${index}`}>
                    <td className="cert-table__index">{index + 1}</td>
                    <td>{row.description}</td>
                    <td>{row.quantity || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {photos > 0 && (
            <aside className="cert-photos" data-testid="evidence-photos">
              <h3 className="cert-photos__title">Evidence photos</h3>
              <p className="cert-photos__count">
                {photos} photo{photos === 1 ? "" : "s"} of the work as it was left. Scan to
                review them.
              </p>
              <QrBlock
                label="Evidence photos"
                target={verifyUrl(origin, sheet.publicToken, true)}
                testId="qr-photos"
              />
            </aside>
          )}
        </div>
      </section>

      <section className="cert-section" aria-labelledby="cert-review">
        <h2 className="cert-section__title" id="cert-review">
          <span className="cert-section__step">3</span> Supervisor&rsquo;s review
        </h2>
        <p className="cert-review__result" data-testid="review-result">
          {reviewResultWords(review)}
        </p>
        {review.comment ? (
          <p className="cert-review__comment">&ldquo;{review.comment}&rdquo;</p>
        ) : (
          <p className="cert-review__comment cert-muted">No comment was left.</p>
        )}
      </section>

      <section className="cert-section" aria-labelledby="cert-signatures">
        <h2 className="cert-section__title" id="cert-signatures">
          <span className="cert-section__step">4</span> Electronic signatures
        </h2>
        <div className="cert-signs">
          {SIGNATURE_SLOTS.map((slot) => {
            const signature = signatureFor(sheet.signatures, slot.role);
            return (
              <article
                className="cert-sign"
                key={slot.role}
                data-testid={`signature-box-${slot.role}`}
                aria-label={slot.title}
              >
                <h3 className="cert-sign__title">{slot.title}</h3>
                {signature ? (
                  <>
                    <p className="cert-sign__role" data-testid={`signature-role-${slot.role}`}>
                      {signerRole(signature, slot.expectation)}
                    </p>
                    <div className="cert-sign__mark">
                      {signature.has_image && signature.image_url ? (
                        <img
                          className="cert-sign__image"
                          src={resolveApiUrl(signature.image_url)}
                          alt={`Signature of ${signature.signer_name}`}
                        />
                      ) : (
                        <span className="cert-sign__typed" data-testid={`signature-mark-${slot.role}`}>
                          {signature.typed_text || signature.signer_name}
                        </span>
                      )}
                    </div>
                    <p className="cert-sign__name" data-testid={`signature-name-${slot.role}`}>
                      {signature.signer_name}
                    </p>
                    <p className="cert-sign__when">Signed {formatStamp(signature.signed_at)}</p>
                    {signature.on_behalf_of ? (
                      <p
                        className="cert-sign__onbehalf"
                        data-testid={`signature-on-behalf-${slot.role}`}
                      >
                        on behalf of the {signature.on_behalf_of}
                      </p>
                    ) : null}
                    {signature.comment ? (
                      <p className="cert-sign__comment" data-testid={`signature-comment-${slot.role}`}>
                        <span className="cert-sign__comment-label">Comment: </span>
                        {signature.comment}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <>
                    <p className="cert-sign__role">{slot.expectation}</p>
                    <div className="cert-sign__mark cert-sign__mark--empty">
                      <span className="cert-muted">Awaiting signature</span>
                    </div>
                    <p className="cert-sign__when">Not signed yet</p>
                  </>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {approved && (
        <div className="cert-close">
          <QrBlock
            label="Verify this certificate"
            target={verifyUrl(origin, sheet.publicToken)}
            testId="qr-certificate"
          />
          <p className="cert-close__note">
            Scan, or open <span className="cert-close__link">{verifyUrl(origin, sheet.publicToken)}</span> to
            check this certificate against ISMP.
          </p>
        </div>
      )}

      <footer className="cert-foot">
        Generated by ISMP · {formatDay(new Date().toISOString())} · Page 1 of 1
      </footer>
    </article>
  );
}
