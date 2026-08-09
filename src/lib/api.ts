import type { ApiEnvelope, ApiErrorBody } from '@/lib/api-types'

/**
 * API client. All server state flows through here — components never call
 * `fetch` directly. Auth uses httpOnly cookies (`credentials: 'include'`);
 * the client never reads or writes tokens. On a 401 it refreshes the session
 * once and retries the original request.
 */

const API_BASE = (import.meta.env.VITE_API_URL ?? '/api/v1').replace(/\/+$/, '')

export function getApiBase(): string {
  return API_BASE
}

export class ApiError extends Error {
  readonly code: string
  readonly status: number
  readonly details?: Record<string, unknown>

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.details = details
  }
}

const REFRESH_PATH = '/auth/refresh'

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

interface RequestInitOptions {
  method: HttpMethod
  body?: unknown
  query?: Record<string, string | number | boolean | undefined | null>
  signal?: AbortSignal
}

function buildUrl(path: string, query?: RequestInitOptions['query']): string {
  const url = `${API_BASE}${path}`
  if (!query) return url
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue
    params.set(key, String(value))
  }
  const qs = params.toString()
  return qs ? `${url}?${qs}` : url
}

let refreshing: Promise<boolean> | null = null

async function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(`${API_BASE}${REFRESH_PATH}`, {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
    .then((res) => res.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

/** Fired when a 401 can't be repaired by refresh — the session is gone. */
export const AUTH_EXPIRED_EVENT = 'auth:expired'

function emitSessionExpired(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT))
  }
}

async function parseEnvelope(response: Response): Promise<ApiEnvelope<unknown> | null> {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text) as ApiEnvelope<unknown>
  } catch {
    return null
  }
}

function toApiError(response: Response, body: ApiErrorBody | null): ApiError {
  if (body) return new ApiError(response.status, body.code, body.message, body.details)
  return new ApiError(
    response.status,
    'REQUEST_FAILED',
    `Request failed with status ${response.status}`,
  )
}

async function request<T>(path: string, options: RequestInitOptions): Promise<T> {
  const url = buildUrl(path, options.query)

  const doFetch = (): Promise<Response> =>
    fetch(url, {
      method: options.method,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    })

  let response = await doFetch()

  if (response.status === 401 && !path.startsWith(REFRESH_PATH)) {
    if (await refreshSession()) {
      response = await doFetch()
    } else {
      emitSessionExpired()
      throw new ApiError(401, 'UNAUTHENTICATED', 'Your session has expired. Please sign in again.')
    }
  }

  const payload = await parseEnvelope(response)

  if (!response.ok) {
    throw toApiError(
      response,
      payload && payload.success === false ? payload.error : null,
    )
  }
  if (!payload || payload.success !== true) {
    throw new ApiError(response.status, 'INVALID_RESPONSE', 'Unexpected response from server')
  }
  return payload.data as T
}

async function requestText(path: string, query?: RequestInitOptions['query']): Promise<string> {
  const response = await fetch(buildUrl(path, query), {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'text/csv' },
  })
  if (!response.ok) {
    const payload = await parseEnvelope(response)
    throw toApiError(
      response,
      payload && payload.success === false ? payload.error : null,
    )
  }
  return response.text()
}

export interface ApiClient {
  get<T>(path: string, query?: RequestInitOptions['query'], signal?: AbortSignal): Promise<T>
  post<T>(path: string, body?: unknown): Promise<T>
  patch<T>(path: string, body?: unknown): Promise<T>
  put<T>(path: string, body?: unknown): Promise<T>
  del<T>(path: string): Promise<T>
  getText(path: string, query?: RequestInitOptions['query']): Promise<string>
}

export const api: ApiClient = {
  get: <T>(path: string, query?: RequestInitOptions['query'], signal?: AbortSignal) =>
    request<T>(path, { method: 'GET', query, signal }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
  del: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  getText: (path: string, query?: RequestInitOptions['query']) => requestText(path, query),
}
