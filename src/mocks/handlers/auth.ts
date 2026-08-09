import { http } from 'msw'
import type { AuthSession, LoginInput, RegisterInput } from '@/lib/api-types'
import { getDb, saveDb, uid, findTenantById, type TenantRecord } from '@/mocks/db'
import {
  clearSessionHeaders,
  fail,
  getSessionId,
  ok,
  requireAuth,
  setSessionHeaders,
} from '@/mocks/context'
import { slugify } from '@/utils/format'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function toSessionResponse(userId: string, tenant: TenantRecord | null): AuthSession {
  return {
    user: {
      id: userId,
      tenantId: tenant?.id ?? null,
      email: (getDb().users.find((u) => u.id === userId)?.email ?? '').toLowerCase(),
      name: getDb().users.find((u) => u.id === userId)?.name ?? '',
      role: getDb().users.find((u) => u.id === userId)?.role ?? 'OWNER',
    },
    business: tenant ? tenant.profile : null,
  }
}

function createSession(userId: string): string {
  const db = getDb()
  const sessionId = uid('sess')
  db.sessions[sessionId] = userId
  saveDb()
  return sessionId
}

function uniqueSlug(base: string): string {
  const db = getDb()
  let slug = slugify(base) || 'business'
  let candidate = slug
  let n = 2
  while (db.tenants.some((t) => t.profile.slug === candidate)) {
    candidate = `${slug}-${n}`
    n += 1
  }
  return candidate
}

export const authHandlers = [
  http.post('/api/v1/auth/register', async ({ request }) => {
    const body = (await request.json()) as RegisterInput

    const email = body.email?.trim().toLowerCase()
    if (!email || !EMAIL_RE.test(email)) {
      return fail(400, 'INVALID_EMAIL', 'Enter a valid email address.')
    }
    if (!body.password || body.password.length < 8) {
      return fail(400, 'WEAK_PASSWORD', 'Password must be at least 8 characters.')
    }
    if (!body.businessName?.trim()) {
      return fail(400, 'INVALID_BUSINESS', 'Give your business a name.')
    }
    if (!body.ownerName?.trim()) {
      return fail(400, 'INVALID_OWNER', 'Tell us your name.')
    }

    const db = getDb()
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      return fail(409, 'EMAIL_TAKEN', 'An account with that email already exists.')
    }

    const now = new Date().toISOString()
    const tenant: TenantRecord = {
      id: uid('tnt'),
      profile: {
        id: uid('tnt'),
        name: body.businessName.trim(),
        ownerName: body.ownerName.trim(),
        email,
        phone: '',
        address: '',
        timezone: body.timezone || 'UTC',
        slug: uniqueSlug(body.businessName),
        tagline: '',
        description: '',
        logoUrl: null,
        setupComplete: false,
        publishedAt: null,
        createdAt: now,
      },
      settings: {
        slotIntervalMinutes: 30,
        minNoticeMinutes: 60,
        maxAdvanceDays: 60,
        defaultBufferMinutes: 0,
        requirePaymentForBooking: false,
      },
      subscription: { plan: 'FREE', status: 'ACTIVE' },
    }

    const user = {
      id: uid('usr'),
      tenantId: tenant.id,
      email,
      name: body.ownerName.trim(),
      role: 'OWNER' as const,
      password: body.password,
      timezone: tenant.profile.timezone,
    }

    db.tenants.push(tenant)
    db.users.push(user)
    db.notifications[tenant.id] = {
      BOOKING_CONFIRMED: ['EMAIL', 'WHATSAPP'],
      BOOKING_CANCELLED: ['EMAIL'],
      BOOKING_RESCHEDULED: ['EMAIL'],
      REMINDER: ['EMAIL', 'WHATSAPP'],
      BUSINESS_ALERT: ['EMAIL'],
    }
    saveDb()

    const sessionId = createSession(user.id)
    return ok(toSessionResponse(user.id, tenant), { headers: setSessionHeaders(sessionId) })
  }),

  http.post('/api/v1/auth/login', async ({ request }) => {
    const body = (await request.json()) as LoginInput
    const email = body.email?.trim().toLowerCase()
    const db = getDb()

    if (!email || !body.password) {
      return fail(400, 'INVALID_CREDENTIALS', 'Enter your email and password.')
    }

    const user = db.users.find((u) => u.email.toLowerCase() === email)
    if (!user || user.password !== body.password) {
      return fail(401, 'INVALID_CREDENTIALS', 'The email or password is incorrect.')
    }

    const tenant = user.tenantId ? findTenantById(user.tenantId) : null
    if (tenant && tenant.subscription.status === 'DISABLED') {
      return fail(403, 'ACCOUNT_DISABLED', 'This account has been disabled. Contact support.')
    }

    const sessionId = createSession(user.id)
    return ok(toSessionResponse(user.id, tenant), { headers: setSessionHeaders(sessionId) })
  }),

  http.post('/api/v1/auth/refresh', async ({ request }) => {
    const sessionId = getSessionId(request)
    const db = getDb()
    if (!sessionId || !db.sessions[sessionId]) {
      return fail(401, 'UNAUTHENTICATED', 'Your session has expired.')
    }
    const userId = db.sessions[sessionId]
    if (sessionId) delete db.sessions[sessionId]
    const next = createSession(userId)
    saveDb()
    return ok({ ok: true }, { headers: setSessionHeaders(next) })
  }),

  http.post('/api/v1/auth/logout', async ({ request }) => {
    const sessionId = getSessionId(request)
    if (sessionId) {
      const db = getDb()
      delete db.sessions[sessionId]
      saveDb()
    }
    return ok({ ok: true }, { headers: clearSessionHeaders() })
  }),

  http.post('/api/v1/auth/forgot-password', async () => {
    // Mock: always succeed so the flow is exercisable end-to-end.
    return ok({ ok: true })
  }),

  http.get('/api/v1/auth/me', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const tenant = auth.ctx.user.tenantId ? findTenantById(auth.ctx.user.tenantId) : null
    return ok(toSessionResponse(auth.ctx.user.id, tenant))
  }),
]
