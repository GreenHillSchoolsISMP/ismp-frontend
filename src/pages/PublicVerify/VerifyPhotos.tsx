import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { X } from "lucide-react";
import { fetchPublicPhotos, type CertificatePhoto } from "../../api/certificates";
import { resolveApiUrl } from "../../api/ismp";
import { useNoindex } from "./useNoindex";
import { VerifyFrame, VerifyUnavailable } from "./VerifyFrame";

/**
 * /verify/:token/photos — the evidence photos behind the QR code on a
 * certificate. Anyone with the link may look; a tap opens one large.
 */
export function VerifyPhotos() {
  const { token = "" } = useParams();
  useNoindex();
  const [large, setLarge] = useState<CertificatePhoto | null>(null);

  const query = useQuery({
    queryKey: ["public-certificate-photos", token],
    queryFn: ({ signal }) => fetchPublicPhotos(token, signal),
    enabled: Boolean(token),
    retry: false,
  });

  useEffect(() => {
    if (!large) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLarge(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [large]);

  if (query.isLoading) {
    return (
      <VerifyFrame eyebrow="GreenHill Schools · ISMP" title="Evidence photos">
        <p className="verify-loading">Loading the photos…</p>
      </VerifyFrame>
    );
  }

  const photos = query.data?.photos ?? [];
  if (query.isError || !query.data) {
    return <VerifyUnavailable />;
  }

  return (
    <VerifyFrame eyebrow="GreenHill Schools · ISMP" title="Evidence photos">
      {photos.length === 0 ? (
        <p className="verify-missing__detail">No evidence photos were attached to this certificate.</p>
      ) : (
        <>
          <p className="verify-photos__lead">
            {photos.length} photo{photos.length === 1 ? "" : "s"} of the work as it was left.
            Tap one to see it larger.
          </p>
          <ul className="verify-photos__grid" data-testid="verify-photo-grid">
            {photos.map((photo) => (
              <li key={photo.index}>
                <button
                  type="button"
                  className="verify-photos__tile"
                  onClick={() => setLarge(photo)}
                  aria-label={`Open photo ${photo.index} larger`}
                >
                  <img
                    src={resolveApiUrl(photo.url)}
                    alt={photo.name || `Evidence photo ${photo.index}`}
                    loading="lazy"
                  />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {large && (
        <div
          className="verify-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`Photo ${large.index}`}
          onClick={() => setLarge(null)}
        >
          <button
            type="button"
            className="verify-lightbox__close"
            onClick={() => setLarge(null)}
            aria-label="Close the photo"
          >
            <X size={22} aria-hidden="true" />
          </button>
          <img
            className="verify-lightbox__image"
            src={resolveApiUrl(large.url)}
            alt={large.name || `Evidence photo ${large.index}`}
          />
        </div>
      )}
    </VerifyFrame>
  );
}

export default VerifyPhotos;
