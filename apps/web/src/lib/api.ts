import { z } from 'zod';
import { apiErrorSchema, envelope, type Meta } from '@rizal/contracts';

export const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? 'http://localhost:8787';
const SNAPSHOT_BASE = '/content/v1';
const API_TIMEOUT_MS = 8000;

export interface Envelope<T> {
  data: T;
  meta: Meta;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: { path: string; message: string }[] = [],
  ) {
    super(message);
  }
  /** Validation, missing records and version conflicts should not be retried automatically. */
  get retryable() {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }
}

async function readJson(res: Response) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function withTimeout(signal: AbortSignal | undefined, ms: number) {
  const timeout = AbortSignal.timeout(ms);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

async function request<T>(url: string, schema: z.ZodType<T>, init: RequestInit & { timeoutMs?: number } = {}): Promise<Envelope<T>> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: withTimeout(init.signal ?? undefined, init.timeoutMs ?? API_TIMEOUT_MS) });
  } catch (e) {
    if (init.signal?.aborted) throw e; // superseded request: let TanStack Query handle cancellation
    throw new ApiError(0, 'NETWORK', 'The archive service could not be reached.');
  }
  const body = await readJson(res);
  if (!res.ok) {
    const err = apiErrorSchema.safeParse(body);
    if (err.success) throw new ApiError(res.status, err.data.error.code, err.data.error.message, err.data.error.details ?? []);
    throw new ApiError(res.status, 'HTTP_ERROR', `Request failed (${res.status}).`);
  }
  const parsed = envelope(schema).safeParse(body);
  if (!parsed.success) throw new ApiError(502, 'INVALID_RESPONSE', 'The archive returned data in an unexpected format.');
  return parsed.data as Envelope<T>;
}

/** Reads the same-origin, versioned public snapshot. */
export function fetchSnapshot<T>(path: string, schema: z.ZodType<T>, signal?: AbortSignal) {
  return request(`${SNAPSHOT_BASE}/${path}`, schema, { signal, timeoutMs: 15_000 });
}

/** Live API GET. */
export function fetchApi<T>(path: string, schema: z.ZodType<T>, signal?: AbortSignal) {
  return request(`${API_BASE}/api/v1${path}`, schema, { signal, headers: { Accept: 'application/json' } });
}

/**
 * Module pages: live API first; on network failure or 5xx (e.g. a sleeping free-tier server)
 * fall back to the reviewed snapshot. The returned meta.source says which one answered.
 */
export async function fetchWithFallback<T>(apiPath: string, snapshotPath: string, schema: z.ZodType<T>, signal?: AbortSignal) {
  try {
    return await fetchApi(apiPath, schema, signal);
  } catch (e) {
    if (e instanceof ApiError && e.retryable) return fetchSnapshot(snapshotPath, schema, signal);
    throw e;
  }
}

export function postApi<T>(path: string, body: unknown, schema: z.ZodType<T>, signal?: AbortSignal) {
  return request(`${API_BASE}/api/v1${path}`, schema, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
    timeoutMs: 75_000, // allow a cold free-tier server to wake (~1 minute)
  });
}

/** One fire-and-forget wake request per page load so a sleeping API starts while the visitor reads. */
let woke = false;
export function wakeApi() {
  if (woke) return;
  woke = true;
  fetch(`${API_BASE}/health`, { mode: 'cors', cache: 'no-store', signal: AbortSignal.timeout(75_000) }).catch(() => undefined);
}
