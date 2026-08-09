import { http } from 'msw'
import type { AdminBusinessRow, AdminMetrics, SubscriptionPlan } from '@/lib/api-types'
import { getDb, saveDb } from '@/mocks/db'
import { fail, ok, requireAuth } from '@/mocks/context'

export const adminHandlers = [
  http.get('/api/v1/admin/businesses', ({ request }) => {
    const auth = requireAuth(request, { role: 'SUPER_ADMIN' })
    if (!auth.ok) return auth.response

    const url = new URL(request.url)
    const search = (url.searchParams.get('search') ?? '').toLowerCase().trim()
    const db = getDb()

    let tenants = db.tenants.toSorted((a, b) => (a.profile.createdAt < b.profile.createdAt ? 1 : -1))
    if (search) {
      tenants = tenants.filter(
        (t) =>
          t.profile.name.toLowerCase().includes(search) ||
          t.profile.email.toLowerCase().includes(search) ||
          t.profile.slug.toLowerCase().includes(search),
      )
    }

    const rows: AdminBusinessRow[] = tenants.map((t) => ({
      id: t.id,
      name: t.profile.name,
      email: t.profile.email,
      ownerName: t.profile.ownerName,
      slug: t.profile.slug,
      plan: t.subscription.plan,
      status: t.subscription.status,
      setupComplete: t.profile.setupComplete,
      appointmentCount: db.appointments.filter((a) => a.tenantId === t.id).length,
      createdAt: t.profile.createdAt,
    }))

    return ok({ items: rows, total: rows.length, page: 1, pageSize: rows.length })
  }),

  http.patch('/api/v1/admin/businesses/:id', async ({ request, params }) => {
    const auth = requireAuth(request, { role: 'SUPER_ADMIN' })
    if (!auth.ok) return auth.response

    const id = String(params.id)
    const body = (await request.json()) as {
      status?: 'ACTIVE' | 'DISABLED' | 'SUSPENDED'
      plan?: SubscriptionPlan
    }
    const db = getDb()
    const tenant = db.tenants.find((t) => t.id === id)
    if (!tenant) return fail(404, 'NOT_FOUND', 'Business not found.')

    if (body.status !== undefined) tenant.subscription.status = body.status
    if (body.plan !== undefined) tenant.subscription.plan = body.plan
    saveDb()
    return ok(tenant.subscription)
  }),

  http.get('/api/v1/admin/metrics', ({ request }) => {
    const auth = requireAuth(request, { role: 'SUPER_ADMIN' })
    if (!auth.ok) return auth.response

    const db = getDb()
    const thisMonth = new Date()
    const monthKey = `${thisMonth.getUTCFullYear()}-${String(thisMonth.getUTCMonth() + 1).padStart(2, '0')}`

    const metrics: AdminMetrics = {
      totalBusinesses: db.tenants.length,
      activeBusinesses: db.tenants.filter((t) => t.subscription.status === 'ACTIVE').length,
      totalRevenueCents: db.payments
        .filter((p) => p.status === 'PAID')
        .reduce((s, p) => s + p.amountCents, 0),
      totalAppointments: db.appointments.length,
      businessesThisMonth: db.tenants.filter((t) => t.profile.createdAt.startsWith(monthKey)).length,
      bookingsThisMonth: db.appointments.filter((a) => a.createdAt.startsWith(monthKey)).length,
    }
    return ok(metrics)
  }),
]
