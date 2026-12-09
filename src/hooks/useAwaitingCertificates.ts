import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { fetchCertificates, type CertificateSummary } from '../api/certificates';
import { queryClient } from '../api/queryClient';
import { useOptionalUser } from '../context/UserContext';
import { CERTIFICATE_PAGE_ROLES } from '../utils/roleAccess';

const KEY = ['certificates', 'awaiting-my-signature'] as const;

export interface AwaitingCertificates {
  /** Certificates waiting for the signed-in person's own signature. */
  items: CertificateSummary[];
  count: number;
}

const NONE: AwaitingCertificates = { items: [], count: 0 };

/**
 * The completion certificates waiting for this person's pen, used by the rail
 * badge and by the dashboard card so the two can never disagree.
 *
 * It reads through the shared query cache, so the rail and the page share one
 * request, and it refreshes on every route change so signing a certificate
 * updates the count without a reload.
 */
export function useAwaitingCertificates(): AwaitingCertificates {
  const role = useOptionalUser()?.profile.role ?? '';
  const eligible = CERTIFICATE_PAGE_ROLES.includes(role);
  const { pathname } = useLocation();
  const [state, setState] = useState<AwaitingCertificates>(NONE);

  useEffect(() => {
    if (!eligible) {
      setState(NONE);
      return;
    }

    let live = true;
    queryClient
      .fetchQuery({
        queryKey: KEY,
        queryFn: () => fetchCertificates({ awaiting: true }),
        staleTime: 0,
        retry: false,
      })
      .then((list) => {
        if (!live) return;
        const items = list?.results ?? [];
        setState({
          items,
          count: list?.awaiting_my_signature ?? items.length,
        });
      })
      .catch(() => {
        // A rail badge is not worth an error state: no count, no badge.
        if (live) setState(NONE);
      });

    return () => {
      live = false;
    };
  }, [eligible, pathname]);

  return state;
}
