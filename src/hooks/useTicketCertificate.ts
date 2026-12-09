import { useQuery } from '@tanstack/react-query';
import { fetchCertificate, fetchCertificates, type StaffCertificate } from '../api/certificates';

export interface TicketCertificate {
  /** Blank until the server has made the certificate for this ticket. */
  certificateNo: string;
  certificate: StaffCertificate | undefined;
}

/**
 * The completion certificate a ticket already has, if any.
 *
 * The ticket payload has no certificate number, so the list endpoint is asked
 * for the ticket's certificates first. Both steps go through the shared query
 * cache, so the panel on the ticket page and the banner shown right after
 * resolving share one request.
 */
export function useTicketCertificate(ticketNumber: string): TicketCertificate {
  const list = useQuery({
    queryKey: ['ticket-certificate', ticketNumber],
    queryFn: ({ signal }) => fetchCertificates({ ticket: ticketNumber }, signal),
    enabled: Boolean(ticketNumber),
    retry: false,
  });

  const certificateNo = list.data?.results?.[0]?.certificate_no ?? '';
  const detail = useQuery({
    queryKey: ['certificate', certificateNo],
    queryFn: ({ signal }) => fetchCertificate(certificateNo, signal),
    enabled: Boolean(certificateNo),
    retry: false,
  });

  return { certificateNo, certificate: detail.data };
}
