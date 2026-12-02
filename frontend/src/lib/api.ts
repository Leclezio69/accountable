// The one way the app talks to the backend. Every failure becomes an ApiError with a plain message,
// and a 422 also carries a message for each field (UI-4, TBL-4).

export type FieldErrors = Record<string, string>;

export const UNREACHABLE_MESSAGE = "Can't reach Accountable's server. Check that it's running, then try again.";
const FALLBACK_MESSAGE = "Something went wrong, so the change wasn't saved. Try again.";

export class ApiError extends Error {
  /** The HTTP status, or 0 when the server couldn't be reached. */
  readonly status: number;
  readonly fields: FieldErrors;

  constructor(message: string, status: number, fields: FieldErrors = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

interface ErrorBody {
  message?: unknown;
  fields?: unknown;
}

async function readJson(response: Response): Promise<unknown> {
  if (!response.headers.get('content-type')?.includes('application/json')) return undefined;
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

function toFieldErrors(value: unknown): FieldErrors {
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}

async function request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(UNREACHABLE_MESSAGE, 0);
  }

  if (response.status === 204) return undefined as T;
  const data = await readJson(response);
  if (response.ok) return data as T;

  // Accountable's server always answers errors with JSON. Without it, the request never got there,
  // for example when the dev server's proxy can't connect.
  if (data === undefined) {
    if (response.status >= 500) throw new ApiError(UNREACHABLE_MESSAGE, 0);
    throw new ApiError(FALLBACK_MESSAGE, response.status);
  }

  const { message, fields } = data as ErrorBody;
  throw new ApiError(typeof message === 'string' ? message : FALLBACK_MESSAGE, response.status, toFieldErrors(fields));
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>('GET', path, undefined, signal),
  post: <T>(path: string, body: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: (path: string) => request<void>('DELETE', path),
};

/** The message to show for any error thrown while loading or saving. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : FALLBACK_MESSAGE;
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

/**
 * Splits a failed save into errors shown next to the form's fields, and a message for the whole form when
 * something went wrong that no field shows.
 */
export function formErrors(
  error: unknown,
  shownFields: readonly string[],
): { fields: FieldErrors; message: string | null } {
  if (!(error instanceof ApiError)) return { fields: {}, message: errorMessage(error) };
  const fields = Object.fromEntries(Object.entries(error.fields).filter(([field]) => shownFields.includes(field)));
  const unshown = Object.keys(error.fields).length > Object.keys(fields).length;
  return { fields, message: Object.keys(fields).length === 0 || unshown ? error.message : null };
}
