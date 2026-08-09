import { HttpResponse } from 'msw'
import type { ApiErrorEnvelope, ApiSuccessEnvelope, UserRole } from '@/lib/api-types'
import { getDb, type TenantRecord, type UserRecord } from '@/mocks/db'

export const SESSION_COOKIE = 'bf_session'
export const SESSION_TTL_SECONDS = 7 * 24 * 3600

export type MockResponse = Response

export function ok<T>(data: T, init: ResponseInit = {}): MockResponse {
  const envelope: ApiSuccessEnvelope<T> = { success: true, data }
  return HttpResponse.json(envelope, { status: 200, ...init })
}

export function fail(
  status: number,
  code: string,
  message: string,
  details?: Record<string, unknown>,
): MockResponse {
  const envelope: ApiErrorEnvelope = {
    success: false,
    error: details ? { code, message, details } : { code, message },
  }
  return HttpResponse.json(envelope, { status })
}

export function parseCookies(header: string | null): Record<string, string> {
  if (!header) return {}
  const out: Record<string, string> = {}
  for (const part of header.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const name = part.slice(0, idx).trim()
    const value = part.slice(idx + 1).trim()
    if (name) out[name] = value
  }
  return out
}

export function setSessionHeaders(sessionId: string): Record<string, string> {
  return {
    'Set-Cookie': `${SESSION_COOKIE}=${sessionId}; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}`,
  }
}

export function clearSessionHeaders(): Record<string, string> {
  return {
    'Set-Cookie': `${SESSION_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0`,
  }
}

export function getSessionId(request: Request): string | null {
  const header = request.headers.get('cookie')
  const headerCookies = parseCookies(header)
  if (headerCookies[SESSION_COOKIE]) return headerCookies[SESSION_COOKIE]
  // MSW can't inject the cookie header in the browser (forbidden request
  // header), but it does persist Set-Cookie to document.cookie.
  const docCookies = parseCookies(typeof document !== 'undefined' ? document.cookie : '')
  return docCookies[SESSION_COOKIE] ?? null
}

export function getAuthUser(request: Request): UserRecord | null {
  const sessionId = getSessionId(request)
  if (!sessionId) return null
  const db = getDb()
  const userId = db.sessions[sessionId]
  if (!userId) return null
  return db.users.find((u) => u.id === userId) ?? null
}

export interface AuthContext {
  user: UserRecord
  tenant: TenantRecord | null
}

export type AuthResult =
  | { ok: true; ctx: AuthContext }
  | { ok: false; response: MockResponse }

export function requireAuth(
  request: Request,
  opts?: { role?: UserRole },
): AuthResult {
  const user = getAuthUser(request)
  if (!user) {
    return {
      ok: false,
      response: fail(401, 'UNAUTHENTICATED', 'You need to be signed in to do that.'),
    }
  }
  if (opts?.role && user.role !== opts.role) {
    return {
      ok: false,
      response: fail(403, 'FORBIDDEN', 'You do not have permission to do that.'),
    }
  }
  const tenant = user.tenantId ? getDb().tenants.find((t) => t.id === user.tenantId) ?? null : null
  if (user.tenantId && !tenant) {
    return {
      ok: false,
      response: fail(404, 'TENANT_NOT_FOUND', 'Your business account was not found.'),
    }
  }
  return { ok: true, ctx: { user, tenant } }
}
