import { http } from 'msw'
import type {
  Appointment,
  AppointmentFilters,
  AppointmentInput,
  AppointmentStatus,
  BookingRequest,
  BookingResult,
  Customer,
  ListResponse,
} from '@/lib/api-types'
import { findTenantBySlug, getDb, saveDb, toPublicAppointment, uid } from '@/mocks/db'
import { fail, ok, requireAuth } from '@/mocks/context'
import { validateBookingSlot } from '@/mocks/booking'
import { toDateKey } from '@/utils/timezone'
import type { TenantRecord } from '@/mocks/db'

function customerFor(tenantId: string, input: { name: string; email: string; phone: string }): Customer {
  const db = getDb()
  const email = input.email.trim().toLowerCase()
  const existing =
    db.customers.find((c) => c.tenantId === tenantId && c.email.toLowerCase() === email) ??
    (input.phone
      ? db.customers.find((c) => c.tenantId === tenantId && c.phone === input.phone)
      : undefined)
  if (existing) {
    existing.name = input.name.trim() || existing.name
    existing.phone = input.phone || existing.phone
    existing.email = email
    return existing
  }
  const customer: Customer = {
    id: uid('cus'),
    tenantId,
    name: input.name.trim(),
    email,
    phone: input.phone,
    notes: '',
    createdAt: new Date().toISOString(),
  }
  db.customers.push(customer)
  return customer
}

function buildPaymentUrl(slug: string, appointmentId: string): string {
  return `/booking/${slug}/checkout/${appointmentId}`
}

function requiresPayment(tenant: TenantRecord): boolean {
  return tenant.settings.requirePaymentForBooking
}

function applyFilters(tenantId: string, timezone: string, filters: AppointmentFilters): Appointment[] {
  const db = getDb()
  let items = db.appointments
    .filter((a) => a.tenantId === tenantId)
    .map(toPublicAppointment)
    .toSorted((a, b) => (a.start < b.start ? -1 : 1))

  if (filters.from) items = items.filter((a) => toDateKey(new Date(a.start), timezone) >= (filters.from ?? ''))
  if (filters.to) items = items.filter((a) => toDateKey(new Date(a.start), timezone) <= (filters.to ?? ''))
  if (filters.status) items = items.filter((a) => a.status === filters.status)
  if (filters.serviceId) items = items.filter((a) => a.serviceId === filters.serviceId)
  if (filters.search) {
    const q = filters.search.toLowerCase()
    items = items.filter(
      (a) =>
        a.customer.name.toLowerCase().includes(q) ||
        a.customer.email.toLowerCase().includes(q) ||
        a.customer.phone.toLowerCase().includes(q),
    )
  }
  return items
}

export const appointmentHandlers = [
  http.get('/api/v1/appointments', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const tenantId = auth.ctx.user.tenantId
    if (!tenantId) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const url = new URL(request.url)
    const filters: AppointmentFilters = {
      from: url.searchParams.get('from') ?? undefined,
      to: url.searchParams.get('to') ?? undefined,
      status: (url.searchParams.get('status') as AppointmentStatus | null) ?? undefined,
      serviceId: url.searchParams.get('service_id') ?? undefined,
      search: url.searchParams.get('search') ?? undefined,
      page: Number(url.searchParams.get('page') ?? 1),
      pageSize: Number(url.searchParams.get('page_size') ?? 100),
    }

    const timezone = auth.ctx.tenant?.profile.timezone ?? 'UTC'
    const all = applyFilters(tenantId, timezone, filters)
    const page = Math.max(1, filters.page ?? 1)
    const pageSize = Math.max(1, filters.pageSize ?? 100)
    const items = all.slice((page - 1) * pageSize, page * pageSize)
    const payload: ListResponse<Appointment> = { items, total: all.length, page, pageSize }
    return ok(payload)
  }),

  http.get('/api/v1/appointments/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const id = String(params.id)
    const record = getDb().appointments.find(
      (a) => a.id === id && a.tenantId === auth.ctx.user.tenantId,
    )
    if (!record) return fail(404, 'NOT_FOUND', 'Appointment not found.')
    return ok(toPublicAppointment(record))
  }),

  http.post('/api/v1/appointments', async ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const tenant = auth.ctx.tenant
    if (!tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const body = (await request.json()) as AppointmentInput
    const db = getDb()
    const service = db.services.find(
      (s) => s.id === body.serviceId && s.tenantId === tenant.id && s.isActive,
    )
    if (!service) return fail(404, 'NOT_FOUND', 'Service not found.')
    if (!body.customer?.name?.trim()) return fail(400, 'INVALID_CUSTOMER', 'Customer name is required.')

    const validation = validateBookingSlot(tenant, service, body.start, db)
    if (!validation.ok) return fail(409, validation.code, validation.message)

    const customer = customerFor(tenant.id, {
      name: body.customer.name,
      email: body.customer.email ?? `${uid('anon')}@example.com`,
      phone: body.customer.phone ?? '',
    })

    const now = new Date().toISOString()
    const record = {
      id: uid('apt'),
      tenantId: tenant.id,
      serviceId: service.id,
      customerId: customer.id,
      start: new Date(validation.startMs).toISOString(),
      end: new Date(validation.endMs).toISOString(),
      status: 'CONFIRMED' as const,
      paymentStatus: 'PENDING' as const,
      amountCents: service.priceCents,
      currency: service.currency,
      notes: body.customer.notes ?? '',
      source: 'MANUAL' as const,
      createdAt: now,
    }
    db.appointments.push(record)
    saveDb()
    return ok(toPublicAppointment(record))
  }),

  http.patch('/api/v1/appointments/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const tenant = auth.ctx.tenant
    if (!tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const id = String(params.id)
    const body = (await request.json()) as { start: string }
    const db = getDb()
    const record = db.appointments.find((a) => a.id === id && a.tenantId === tenant.id)
    if (!record) return fail(404, 'NOT_FOUND', 'Appointment not found.')
    if (record.status !== 'CONFIRMED' && record.status !== 'PENDING_PAYMENT') {
      return fail(409, 'NOT_RESCHEDULABLE', 'Only upcoming appointments can be rescheduled.')
    }

    const service = db.services.find((s) => s.id === record.serviceId)
    if (!service) return fail(404, 'NOT_FOUND', 'Service not found.')

    const validation = validateBookingSlot(tenant, service, body.start, db, {
      excludeAppointmentId: id,
    })
    if (!validation.ok) return fail(409, validation.code, validation.message)

    record.start = new Date(validation.startMs).toISOString()
    record.end = new Date(validation.endMs).toISOString()
    saveDb()
    return ok(toPublicAppointment(record))
  }),

  http.post('/api/v1/appointments/:id/cancel', ({ request, params }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const id = String(params.id)
    const db = getDb()
    const record = db.appointments.find(
      (a) => a.id === id && a.tenantId === auth.ctx.user.tenantId,
    )
    if (!record) return fail(404, 'NOT_FOUND', 'Appointment not found.')
    if (record.status === 'COMPLETED' || record.status === 'CANCELLED' || record.status === 'NO_SHOW') {
      return fail(409, 'NOT_CANCELLABLE', 'This appointment cannot be cancelled.')
    }
    record.status = 'CANCELLED'
    saveDb()
    return ok(toPublicAppointment(record))
  }),

  http.post('/api/v1/appointments/:id/complete', ({ request, params }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const id = String(params.id)
    const db = getDb()
    const record = db.appointments.find(
      (a) => a.id === id && a.tenantId === auth.ctx.user.tenantId,
    )
    if (!record) return fail(404, 'NOT_FOUND', 'Appointment not found.')
    if (record.status !== 'CONFIRMED') {
      return fail(409, 'INVALID_STATE', 'Only confirmed appointments can be marked complete.')
    }
    record.status = 'COMPLETED'
    record.paymentStatus = 'PAID'
    saveDb()
    return ok(toPublicAppointment(record))
  }),

  http.post('/api/v1/appointments/:id/no-show', ({ request, params }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const id = String(params.id)
    const db = getDb()
    const record = db.appointments.find(
      (a) => a.id === id && a.tenantId === auth.ctx.user.tenantId,
    )
    if (!record) return fail(404, 'NOT_FOUND', 'Appointment not found.')
    if (record.status !== 'CONFIRMED') {
      return fail(409, 'INVALID_STATE', 'Only confirmed appointments can be marked no-show.')
    }
    record.status = 'NO_SHOW'
    saveDb()
    return ok(toPublicAppointment(record))
  }),

  /* --------------------------- public booking --------------------------- */

  http.get('/api/v1/public/appointments/:id', ({ params }) => {
    const id = String(params.id)
    const record = getDb().appointments.find((a) => a.id === id)
    if (!record) return fail(404, 'NOT_FOUND', 'Appointment not found.')
    return ok(toPublicAppointment(record))
  }),

  http.post('/api/v1/public/appointments', async ({ request }) => {
    const body = (await request.json()) as BookingRequest & { slug: string }
    if (!body.slug) return fail(400, 'MISSING_PARAMS', 'A booking page slug is required.')

    const tenant = findTenantBySlug(body.slug)
    if (!tenant) return fail(404, 'NOT_FOUND', 'That booking page does not exist.')
    if (tenant.subscription.status === 'DISABLED') {
      return fail(403, 'BUSINESS_DISABLED', 'This business is not accepting bookings right now.')
    }

    const db = getDb()
    const service = db.services.find(
      (s) =>
        s.id === body.serviceId &&
        s.tenantId === tenant.id &&
        s.isActive &&
        s.isVisibleOnBookingPage,
    )
    if (!service) return fail(404, 'NOT_FOUND', 'That service is no longer bookable.')

    if (!body.name?.trim()) return fail(400, 'INVALID_NAME', 'Your name is required.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email ?? '')) {
      return fail(400, 'INVALID_EMAIL', 'Enter a valid email address.')
    }
    if (!body.phone?.trim()) return fail(400, 'INVALID_PHONE', 'A phone number is required.')

    const validation = validateBookingSlot(tenant, service, body.start, db)
    if (!validation.ok) return fail(409, validation.code, validation.message)

    const customer = customerFor(tenant.id, {
      name: body.name,
      email: body.email,
      phone: body.phone,
    })

    const paymentRequired = requiresPayment(tenant)

    const record = {
      id: uid('apt'),
      tenantId: tenant.id,
      serviceId: service.id,
      customerId: customer.id,
      start: new Date(validation.startMs).toISOString(),
      end: new Date(validation.endMs).toISOString(),
      status: (paymentRequired ? 'PENDING_PAYMENT' : 'CONFIRMED') as Appointment['status'],
      paymentStatus: (paymentRequired ? 'PENDING' : 'PENDING') as Appointment['paymentStatus'],
      amountCents: service.priceCents,
      currency: service.currency,
      notes: body.notes ?? '',
      source: 'BOOKING_PAGE' as const,
      createdAt: new Date().toISOString(),
    }
    db.appointments.push(record)

    if (paymentRequired) {
      db.payments.push({
        id: uid('pay'),
        tenantId: tenant.id,
        appointmentId: record.id,
        amountCents: service.priceCents,
        currency: service.currency,
        status: 'PENDING',
        method: 'CARD',
        createdAt: record.createdAt,
      })
    }
    saveDb()

    const payload: BookingResult = {
      appointmentId: record.id,
      paymentUrl: paymentRequired ? buildPaymentUrl(tenant.profile.slug, record.id) : null,
    }
    return ok(payload)
  }),

  /* Simulated Stripe success — public, token-less in the mock only. */
  http.post('/api/v1/public/appointments/:id/pay', ({ params }) => {
    const id = String(params.id)
    const db = getDb()
    const record = db.appointments.find((a) => a.id === id)
    if (!record) return fail(404, 'NOT_FOUND', 'Appointment not found.')
    if (record.status === 'PENDING_PAYMENT') record.status = 'CONFIRMED'
    record.paymentStatus = 'PAID'
    db.payments.push({
      id: uid('pay'),
      tenantId: record.tenantId,
      appointmentId: record.id,
      amountCents: record.amountCents,
      currency: record.currency,
      status: 'PAID',
      method: 'CARD',
      createdAt: new Date().toISOString(),
    })
    saveDb()
    return ok({ ok: true })
  }),
]
