import { http, HttpResponse } from 'msw'
import type {
  AnalyticsBookings,
  AnalyticsRevenue,
  DashboardOverview,
  PaymentStatus,
  TrendPoint,
} from '@/lib/api-types'
import { getDb, toPublicAppointment } from '@/mocks/db'
import { fail, ok, requireAuth } from '@/mocks/context'
import { toDateKey } from '@/utils/timezone'
import { toCsv } from '@/utils/format'

function tenantAppointments(tenantId: string) {
  return getDb()
    .appointments.filter((a) => a.tenantId === tenantId)
    .map(toPublicAppointment)
}

function revenueOnOrAfter(tenantId: string, startKey: string): number {
  const tz = getDb().tenants.find((t) => t.id === tenantId)?.profile.timezone ?? 'UTC'
  return tenantAppointments(tenantId).reduce((sum, a) => {
    if (a.paymentStatus === 'PAID' && toDateKey(new Date(a.start), tz) >= startKey) {
      return sum + a.amountCents
    }
    return sum
  }, 0)
}

function addDaysKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number)
  const date = new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, (d ?? 1) + days))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

export const dashboardHandlers = [
  http.get('/api/v1/dashboard/overview', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const tenant = auth.ctx.tenant
    if (!tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const tz = tenant.profile.timezone
    const now = Date.now()
    const todayKey = toDateKey(new Date(now), tz)
    const weekKey = addDaysKey(todayKey, -6)
    const all = tenantAppointments(tenant.id)

    const today = all.filter((a) => toDateKey(new Date(a.start), tz) === todayKey)
    const upcoming = all.filter(
      (a) =>
        new Date(a.start).getTime() >= now &&
        (a.status === 'CONFIRMED' || a.status === 'PENDING_PAYMENT'),
    )

    const overview: DashboardOverview = {
      todayCount: today.length,
      todayCompleted: today.filter((a) => a.status === 'COMPLETED').length,
      upcomingCount: upcoming.length,
      revenueToday: today
        .filter((a) => a.paymentStatus === 'PAID')
        .reduce((s, a) => s + a.amountCents, 0),
      revenueWeek: revenueOnOrAfter(tenant.id, weekKey),
      totalCustomers: getDb().customers.filter((c) => c.tenantId === tenant.id).length,
      upcomingAppointments: upcoming.toSorted((a, b) => (a.start < b.start ? -1 : 1)).slice(0, 5),
    }
    return ok(overview)
  }),

  http.get('/api/v1/analytics/bookings', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const tenant = auth.ctx.tenant
    if (!tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const url = new URL(request.url)
    const from = url.searchParams.get('from')
    const to = url.searchParams.get('to')
    const tz = tenant.profile.timezone

    let items = tenantAppointments(tenant.id)
    if (from) items = items.filter((a) => toDateKey(new Date(a.start), tz) >= from)
    if (to) items = items.filter((a) => toDateKey(new Date(a.start), tz) <= to)

    const payload: AnalyticsBookings = {
      total: items.length,
      confirmed: items.filter((a) => a.status === 'CONFIRMED').length,
      completed: items.filter((a) => a.status === 'COMPLETED').length,
      cancelled: items.filter((a) => a.status === 'CANCELLED').length,
      noShow: items.filter((a) => a.status === 'NO_SHOW').length,
    }
    return ok(payload)
  }),

  http.get('/api/v1/analytics/revenue', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const tenant = auth.ctx.tenant
    if (!tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const url = new URL(request.url)
    const from = url.searchParams.get('from')
    const to = url.searchParams.get('to')
    const tz = tenant.profile.timezone

    let items = tenantAppointments(tenant.id)
    if (from) items = items.filter((a) => toDateKey(new Date(a.start), tz) >= from)
    if (to) items = items.filter((a) => toDateKey(new Date(a.start), tz) <= to)

    const byStatus: Record<PaymentStatus, number> = {
      PENDING: 0,
      PARTIALLY_PAID: 0,
      PAID: 0,
      REFUNDED: 0,
    }
    for (const a of items) {
      byStatus[a.paymentStatus] += a.amountCents
    }

    const payload: AnalyticsRevenue = {
      totalCents: items.reduce((s, a) => s + a.amountCents, 0),
      paidCents: byStatus.PAID,
      pendingCents: byStatus.PENDING + byStatus.PARTIALLY_PAID,
      refundedCents: byStatus.REFUNDED,
      byStatus,
    }
    return ok(payload)
  }),

  http.get('/api/v1/analytics/trends', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const tenant = auth.ctx.tenant
    if (!tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const url = new URL(request.url)
    const days = Math.min(90, Math.max(7, Number(url.searchParams.get('days') ?? 30)))
    const tz = tenant.profile.timezone

    const todayKey = toDateKey(new Date(), tz)
    const startKey = addDaysKey(todayKey, -(days - 1))
    const all = tenantAppointments(tenant.id)

    const points: TrendPoint[] = []
    for (let i = 0; i < days; i += 1) {
      const key = addDaysKey(startKey, i)
      const dayItems = all.filter((a) => toDateKey(new Date(a.start), tz) === key)
      points.push({
        date: key,
        bookings: dayItems.length,
        completed: dayItems.filter((a) => a.status === 'COMPLETED').length,
        cancelled: dayItems.filter((a) => a.status === 'CANCELLED').length,
        noShow: dayItems.filter((a) => a.status === 'NO_SHOW').length,
        revenueCents: dayItems
          .filter((a) => a.paymentStatus === 'PAID')
          .reduce((s, a) => s + a.amountCents, 0),
      })
    }
    return ok(points)
  }),

  http.get('/api/v1/analytics/export', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const tenant = auth.ctx.tenant
    if (!tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const url = new URL(request.url)
    const from = url.searchParams.get('from')
    const to = url.searchParams.get('to')
    const tz = tenant.profile.timezone

    let items = tenantAppointments(tenant.id)
    if (from) items = items.filter((a) => toDateKey(new Date(a.start), tz) >= from)
    if (to) items = items.filter((a) => toDateKey(new Date(a.start), tz) <= to)
    items = items.toSorted((a, b) => (a.start < b.start ? -1 : 1))

    const rows = items.map((a) => {
      const z = toDateKey(new Date(a.start), tz)
      const time = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(a.start))
      return [
        a.id,
        z,
        time,
        a.customer.name,
        a.customer.email,
        a.customer.phone,
        a.service.name,
        a.status,
        a.paymentStatus,
        String(a.amountCents / 100),
        a.source,
      ]
    })

    const csv = toCsv([
      ['id', 'date', 'time', 'customer', 'email', 'phone', 'service', 'status', 'payment_status', 'amount', 'source'],
      ...rows,
    ])

    return new HttpResponse(csv, {
      headers: { 'Content-Type': 'text/csv; charset=utf-8' },
    })
  }),
]
