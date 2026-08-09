import { http } from 'msw'
import type { ServiceInput } from '@/lib/api-types'
import { getDb, saveDb, uid } from '@/mocks/db'
import { fail, ok, requireAuth } from '@/mocks/context'

function tenantServices(tenantId: string) {
  return getDb()
    .services.filter((s) => s.tenantId === tenantId)
    .toSorted((a, b) => a.sortOrder - b.sortOrder)
}

function validateService(body: ServiceInput): string | null {
  if (!body.name?.trim()) return 'Give the service a name.'
  if (!Number.isInteger(body.durationMinutes) || body.durationMinutes < 5 || body.durationMinutes > 480) {
    return 'Duration must be between 5 and 480 minutes.'
  }
  if (!Number.isInteger(body.priceCents) || body.priceCents < 0) {
    return 'Price must be a positive amount.'
  }
  if (body.bufferMinutes !== undefined && (body.bufferMinutes < 0 || body.bufferMinutes > 120)) {
    return 'Buffer must be between 0 and 120 minutes.'
  }
  if (body.paymentPolicy === 'PARTIAL') {
    const pct = body.partialPaymentPercentage
    if (pct === undefined || pct <= 0 || pct > 100) {
      return 'Partial deposit must be between 1% and 100%.'
    }
  }
  return null
}

export const serviceHandlers = [
  http.get('/api/v1/services', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    return ok(tenantServices(auth.ctx.user.tenantId ?? ''))
  }),

  http.post('/api/v1/services', async ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    if (!auth.ctx.tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const body = (await request.json()) as ServiceInput
    const error = validateService(body)
    if (error) return fail(400, 'INVALID_SERVICE', error)

    const service = {
      id: uid('svc'),
      tenantId: auth.ctx.tenant.id,
      name: body.name.trim(),
      description: body.description?.trim() ?? '',
      durationMinutes: body.durationMinutes,
      priceCents: body.priceCents,
      currency: body.currency ?? 'USD',
      bufferMinutes: body.bufferMinutes ?? 0,
      paymentPolicy: body.paymentPolicy ?? 'NONE',
      partialPaymentPercentage: body.paymentPolicy === 'PARTIAL' ? (body.partialPaymentPercentage ?? 0) : 0,
      isActive: body.isActive ?? true,
      isVisibleOnBookingPage: body.isVisibleOnBookingPage ?? true,
      sortOrder: body.sortOrder ?? tenantServices(auth.ctx.tenant.id).length + 1,
      createdAt: new Date().toISOString(),
    }

    getDb().services.push(service)
    saveDb()
    return ok(service)
  }),

  http.get('/api/v1/services/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const id = String(params.id)
    const service = getDb().services.find((s) => s.id === id && s.tenantId === auth.ctx.user.tenantId)
    if (!service) return fail(404, 'NOT_FOUND', 'Service not found.')
    return ok(service)
  }),

  http.patch('/api/v1/services/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const id = String(params.id)
    const db = getDb()
    const service = db.services.find((s) => s.id === id && s.tenantId === auth.ctx.user.tenantId)
    if (!service) return fail(404, 'NOT_FOUND', 'Service not found.')

    const body = (await request.json()) as Partial<ServiceInput>
    const merged: ServiceInput = {
      name: body.name ?? service.name,
      description: body.description ?? service.description,
      durationMinutes: body.durationMinutes ?? service.durationMinutes,
      priceCents: body.priceCents ?? service.priceCents,
      currency: body.currency ?? service.currency,
      bufferMinutes: body.bufferMinutes ?? service.bufferMinutes,
      paymentPolicy: body.paymentPolicy ?? service.paymentPolicy,
      partialPaymentPercentage: body.partialPaymentPercentage ?? service.partialPaymentPercentage,
      isActive: body.isActive ?? service.isActive,
      isVisibleOnBookingPage: body.isVisibleOnBookingPage ?? service.isVisibleOnBookingPage,
      sortOrder: body.sortOrder ?? service.sortOrder,
    }
    const error = validateService(merged)
    if (error) return fail(400, 'INVALID_SERVICE', error)

    service.name = merged.name
    service.description = merged.description
    service.durationMinutes = merged.durationMinutes
    service.priceCents = merged.priceCents
    service.currency = merged.currency
    service.bufferMinutes = merged.bufferMinutes
    service.paymentPolicy = merged.paymentPolicy
    service.partialPaymentPercentage = merged.partialPaymentPercentage
    service.isActive = merged.isActive
    service.isVisibleOnBookingPage = merged.isVisibleOnBookingPage
    service.sortOrder = merged.sortOrder

    saveDb()
    return ok(service)
  }),

  http.delete('/api/v1/services/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const id = String(params.id)
    const db = getDb()
    const index = db.services.findIndex((s) => s.id === id && s.tenantId === auth.ctx.user.tenantId)
    if (index === -1) return fail(404, 'NOT_FOUND', 'Service not found.')
    db.services.splice(index, 1)
    saveDb()
    return ok({ ok: true })
  }),

  http.patch('/api/v1/services/:id/activate', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const id = String(params.id)
    const body = (await request.json()) as { isActive: boolean }
    const db = getDb()
    const service = db.services.find((s) => s.id === id && s.tenantId === auth.ctx.user.tenantId)
    if (!service) return fail(404, 'NOT_FOUND', 'Service not found.')
    service.isActive = Boolean(body.isActive)
    saveDb()
    return ok(service)
  }),
]
