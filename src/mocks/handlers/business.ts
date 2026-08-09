import { http } from 'msw'
import type {
  BookingSettings,
  NotificationEvent,
  NotificationPreferences,
  NotificationPreferencesInput,
  PublicBusiness,
  SlotsResponse,
} from '@/lib/api-types'
import { findTenantBySlug, getDb, saveDb, toPublicAppointment } from '@/mocks/db'
import { fail, ok, requireAuth } from '@/mocks/context'
import { generateAvailableDays, type SlotContext } from '@/mocks/slots'

export const businessHandlers = [
  http.get('/api/v1/business/profile', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    if (!auth.ctx.tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')
    return ok(auth.ctx.tenant.profile)
  }),

  http.patch('/api/v1/business/profile', async ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    if (!auth.ctx.tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const body = (await request.json()) as Partial<
      Pick<
        import('@/lib/api-types').BusinessProfile,
        | 'name'
        | 'ownerName'
        | 'email'
        | 'phone'
        | 'address'
        | 'timezone'
        | 'tagline'
        | 'description'
        | 'logoUrl'
      >
    >

    const profile = auth.ctx.tenant.profile
    if (body.name !== undefined) {
      if (!body.name.trim()) return fail(400, 'INVALID_BUSINESS', 'Business name is required.')
      profile.name = body.name.trim()
    }
    if (body.ownerName !== undefined) profile.ownerName = body.ownerName.trim()
    if (body.email !== undefined) profile.email = body.email.trim()
    if (body.phone !== undefined) profile.phone = body.phone.trim()
    if (body.address !== undefined) profile.address = body.address.trim()
    if (body.timezone !== undefined) profile.timezone = body.timezone
    if (body.tagline !== undefined) profile.tagline = body.tagline.trim()
    if (body.description !== undefined) profile.description = body.description.trim()
    if (body.logoUrl !== undefined) profile.logoUrl = body.logoUrl

    saveDb()
    return ok(profile)
  }),

  http.get('/api/v1/business/settings', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    if (!auth.ctx.tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')
    return ok(auth.ctx.tenant.settings)
  }),

  http.patch('/api/v1/business/settings', async ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    if (!auth.ctx.tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const body = (await request.json()) as Partial<BookingSettings>
    const settings = auth.ctx.tenant.settings

    if (body.slotIntervalMinutes !== undefined) {
      if (body.slotIntervalMinutes < 5 || body.slotIntervalMinutes > 240) {
        return fail(400, 'INVALID_SETTING', 'Slot interval must be between 5 and 240 minutes.')
      }
      settings.slotIntervalMinutes = body.slotIntervalMinutes
    }
    if (body.minNoticeMinutes !== undefined) {
      settings.minNoticeMinutes = Math.max(0, body.minNoticeMinutes)
    }
    if (body.maxAdvanceDays !== undefined) {
      settings.maxAdvanceDays = Math.max(1, body.maxAdvanceDays)
    }
    if (body.defaultBufferMinutes !== undefined) {
      settings.defaultBufferMinutes = Math.max(0, body.defaultBufferMinutes)
    }
    if (body.requirePaymentForBooking !== undefined) {
      settings.requirePaymentForBooking = body.requirePaymentForBooking
    }

    saveDb()
    return ok(settings)
  }),

  http.post('/api/v1/business/publish', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const tenant = auth.ctx.tenant
    if (!tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const profile = tenant.profile
    const db = getDb()
    const hasService = db.services.some((s) => s.tenantId === tenant.id)
    const hasAvailability = db.availabilities.some((a) => a.tenantId === tenant.id)
    if (!hasService) return fail(400, 'NOT_READY', 'Add at least one service before publishing.')
    if (!hasAvailability) {
      return fail(400, 'NOT_READY', 'Set a weekly schedule before publishing.')
    }

    profile.setupComplete = true
    profile.publishedAt = new Date().toISOString()
    saveDb()
    return ok(profile)
  }),

  http.get('/api/v1/business/public/:slug', ({ params }) => {
    const slug = String(params.slug)
    const tenant = findTenantBySlug(slug)
    if (!tenant) return fail(404, 'NOT_FOUND', 'That booking page does not exist.')

    const db = getDb()
    const services = db.services
      .filter((s) => s.tenantId === tenant.id && s.isActive && s.isVisibleOnBookingPage)
      .toSorted((a, b) => a.sortOrder - b.sortOrder)

    const payload: PublicBusiness = {
      profile: tenant.profile,
      settings: tenant.settings,
      services,
    }
    return ok(payload)
  }),

  http.get('/api/v1/business/public/:slug/slots', ({ request, params }) => {
    const slug = String(params.slug)
    const tenant = findTenantBySlug(slug)
    if (!tenant) return fail(404, 'NOT_FOUND', 'That booking page does not exist.')

    const url = new URL(request.url)
    const serviceId = url.searchParams.get('service_id')
    const startDate = url.searchParams.get('start_date')
    const endDate = url.searchParams.get('end_date')
    if (!serviceId || !startDate || !endDate) {
      return fail(400, 'MISSING_PARAMS', 'service_id, start_date and end_date are required.')
    }

    const db = getDb()
    const service = db.services.find(
      (s) =>
        s.id === serviceId &&
        s.tenantId === tenant.id &&
        s.isActive &&
        s.isVisibleOnBookingPage,
    )
    if (!service) return fail(404, 'NOT_FOUND', 'Service not found.')

    const appointments = db.appointments
      .filter((a) => a.tenantId === tenant.id && (a.status === 'CONFIRMED' || a.status === 'PENDING_PAYMENT'))
      .map(toPublicAppointment)

    const ctx: SlotContext = {
      timezone: tenant.profile.timezone,
      slotIntervalMinutes: tenant.settings.slotIntervalMinutes,
      minNoticeMinutes: tenant.settings.minNoticeMinutes,
      maxAdvanceDays: tenant.settings.maxAdvanceDays,
      defaultBufferMinutes: tenant.settings.defaultBufferMinutes,
    }

    const weekly = db.availabilities.filter((a) => a.tenantId === tenant.id)
    const overrides = db.overrides.filter((o) => o.tenantId === tenant.id)

    const days = generateAvailableDays(
      ctx,
      startDate,
      endDate,
      weekly,
      overrides,
      service,
      appointments,
    )

    const payload: SlotsResponse = { serviceId, startDate, endDate, days }
    return ok(payload)
  }),

  http.get('/api/v1/business/notifications', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    if (!auth.ctx.tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')
    const db = getDb()
    return ok(db.notifications[auth.ctx.tenant.id] ?? {})
  }),

  http.patch('/api/v1/business/notifications', async ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const tenant = auth.ctx.tenant
    if (!tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')
    const body = (await request.json()) as NotificationPreferencesInput
    const db = getDb()
    const current: NotificationPreferences = db.notifications[tenant.id] ?? ({} as NotificationPreferences)
    const merged = { ...current }
    for (const event of Object.keys(body) as NotificationEvent[]) {
      const channels = body[event]
      if (channels !== undefined) merged[event] = channels
    }
    db.notifications[tenant.id] = merged
    saveDb()
    return ok(merged)
  }),
]
