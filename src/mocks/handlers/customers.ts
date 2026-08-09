import { http } from 'msw'
import type { CustomerWithStats, ListResponse, Payment } from '@/lib/api-types'
import { getDb, saveDb, toPublicAppointment } from '@/mocks/db'
import { fail, ok, requireAuth } from '@/mocks/context'

function customerStats(tenantId: string, customerId: string): {
  appointmentCount: number
  lastVisit: string | null
} {
  const db = getDb()
  const visits = db.appointments
    .filter((a) => a.tenantId === tenantId && a.customerId === customerId)
    .map((a) => a.start)
    .toSorted()
  return {
    appointmentCount: visits.length,
    lastVisit: visits.length > 0 ? visits[visits.length - 1] ?? null : null,
  }
}

export const customerHandlers = [
  http.get('/api/v1/customers', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const tenantId = auth.ctx.user.tenantId
    if (!tenantId) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const url = new URL(request.url)
    const search = (url.searchParams.get('search') ?? '').toLowerCase().trim()
    const db = getDb()

    let customers = db.customers.filter((c) => c.tenantId === tenantId)
    if (search) {
      customers = customers.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          c.email.toLowerCase().includes(search) ||
          c.phone.toLowerCase().includes(search),
      )
    }
    customers = customers.toSorted((a, b) => (a.createdAt < b.createdAt ? 1 : -1))

    const items: CustomerWithStats[] = customers.map((c) => ({
      ...c,
      ...customerStats(tenantId, c.id),
    }))
    const payload: ListResponse<CustomerWithStats> = {
      items,
      total: items.length,
      page: 1,
      pageSize: items.length,
    }
    return ok(payload)
  }),

  http.get('/api/v1/customers/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const id = String(params.id)
    const tenantId = auth.ctx.user.tenantId
    if (!tenantId) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')
    const db = getDb()
    const customer = db.customers.find((c) => c.id === id && c.tenantId === tenantId)
    if (!customer) return fail(404, 'NOT_FOUND', 'Customer not found.')

    const history = db.appointments
      .filter((a) => a.tenantId === tenantId && a.customerId === id)
      .map(toPublicAppointment)
      .toSorted((a, b) => (a.start < b.start ? -1 : 1))

    return ok({ customer: { ...customer, ...customerStats(tenantId, id) }, history })
  }),
]

export const paymentHandlers = [
  http.get('/api/v1/payments', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const tenantId = auth.ctx.user.tenantId
    if (!tenantId) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const url = new URL(request.url)
    const appointmentId = url.searchParams.get('appointment_id')
    let payments = getDb().payments.filter((p) => p.tenantId === tenantId)
    if (appointmentId) payments = payments.filter((p) => p.appointmentId === appointmentId)
    payments = payments.toSorted((a, b) => (a.createdAt < b.createdAt ? 1 : -1))

    const payload: ListResponse<Payment> = {
      items: payments,
      total: payments.length,
      page: 1,
      pageSize: payments.length,
    }
    return ok(payload)
  }),

  http.post('/api/v1/payments/:id/refund', ({ request, params }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const id = String(params.id)
    const db = getDb()
    const payment = db.payments.find((p) => p.id === id && p.tenantId === auth.ctx.user.tenantId)
    if (!payment) return fail(404, 'NOT_FOUND', 'Payment not found.')
    if (payment.status !== 'PAID') {
      return fail(409, 'NOT_REFUNDABLE', 'Only paid payments can be refunded.')
    }
    payment.status = 'REFUNDED'
    const appointment = db.appointments.find((a) => a.id === payment.appointmentId)
    if (appointment) appointment.paymentStatus = 'REFUNDED'
    saveDb()
    return ok(payment)
  }),
]
