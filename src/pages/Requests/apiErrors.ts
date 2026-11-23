/**
 * Error shape used by the My Requests feature.
 *
 * The rest of the app normalises failures with `toApiError`, which reports a
 * `status`/`offline` pair. The requests screens additionally want to know *how*
 * a call failed (timeout vs. offline vs. an HTTP status) so they can offer a
 * useful hint, so everything thrown by `requestsApi` is converted here.
 */

import axios from 'axios';
import { toApiError } from '../../api/client';
import type { ClosedBy } from '../../api/feedback';

export type ApiErrorCode =
  | 'network'
  | 'timeout'
  | 'aborted'
  | 'http'
  | 'invalid-response';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  /** Human-readable message taken from the API's `detail` field when present. */
  readonly detail?: string;
  /** Stable machine code from the API body, e.g. `ticket_already_closed`. */
  readonly apiCode?: string;
  /** Who closed the ticket, when the API said it is already closed. */
  readonly closedBy?: ClosedBy | null;

  constructor(
    message: string,
    options: {
      code: ApiErrorCode;
      status?: number;
      detail?: string;
      apiCode?: string;
      closedBy?: ClosedBy | null;
    }
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = options.code;
    this.status = options.status ?? 0;
    this.detail = options.detail;
    this.apiCode = options.apiCode;
    this.closedBy = options.closedBy;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** User-facing copy for any thrown value. */
export function errorMessage(error: unknown): string {
  if (isApiError(error)) return error.detail ?? error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong while loading your requests.';
}

/** The API's answer when a ticket was already confirmed and closed. */
export interface AlreadyClosedConflict {
  /** `auto` when it closed itself, `null` when the answer did not say. */
  closedBy: ClosedBy | null;
}

const ALREADY_CLOSED = 'ticket_already_closed';

function payloadField(data: unknown, key: string): unknown {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    return undefined;
  }
  return (data as Record<string, unknown>)[key];
}

function readClosedBy(data: unknown): ClosedBy | null {
  const value = payloadField(data, 'closed_by');
  return value === 'requester' || value === 'auto' ? value : null;
}

/**
 * The 409 the API returns once a ticket has been confirmed and closed, or
 * `null` for any other failure. A double click and a link opened twice look
 * the same, so both can end on the same screen.
 */
export function alreadyClosedConflict(
  error: unknown
): AlreadyClosedConflict | null {
  const apiError = isApiError(error) ? error : toRequestError(error);
  if (apiError.status !== 409 || apiError.apiCode !== ALREADY_CLOSED) {
    return null;
  }
  return { closedBy: apiError.closedBy ?? null };
}

/**
 * Convert anything `apiClient` throws (an Axios error, an already normalised
 * {@link ApiError}, or a random value) into the shape the requests UI expects.
 */
export function toRequestError(error: unknown): ApiError {
  if (isApiError(error)) return error;

  if (axios.isAxiosError(error)) {
    if (axios.isCancel(error)) {
      return new ApiError('Request cancelled.', { code: 'aborted' });
    }

    const code = (error as { code?: string }).code;
    if (code === 'ECONNABORTED' || code === 'ETIMEDOUT') {
      return new ApiError('The server took too long to respond.', {
        code: 'timeout',
      });
    }

    const normalised = toApiError(error);
    if (normalised.status === null) {
      return new ApiError(normalised.message, { code: 'network' });
    }

    const payload = error.response?.data;
    const apiCode = payloadField(payload, 'code');
    return new ApiError(normalised.message, {
      code: 'http',
      status: normalised.status,
      detail: normalised.message,
      apiCode: typeof apiCode === 'string' ? apiCode : undefined,
      closedBy: readClosedBy(payload),
    });
  }

  const normalised = toApiError(error);
  return new ApiError(normalised.message, {
    code: 'invalid-response',
    detail: normalised.message,
  });
}
