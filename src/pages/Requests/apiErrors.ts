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

  constructor(
    message: string,
    options: { code: ApiErrorCode; status?: number; detail?: string }
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = options.code;
    this.status = options.status ?? 0;
    this.detail = options.detail;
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

    return new ApiError(normalised.message, {
      code: 'http',
      status: normalised.status,
      detail: normalised.message,
    });
  }

  const normalised = toApiError(error);
  return new ApiError(normalised.message, {
    code: 'invalid-response',
    detail: normalised.message,
  });
}
