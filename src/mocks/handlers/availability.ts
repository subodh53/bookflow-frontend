import { http } from 'msw'
import type {
  AvailabilityOverrideInput,
  SlotsResponse,
  WeeklyAvailability,
  WeeklyAvailabilityInput,
} from '@/lib/api-types'
import { getDb, saveDb, toPublicAppointment, uid } from '@/mocks/db'
import { fail, ok, requireAuth } from '@/mocks/context'
import { generateAvailableDays, type SlotContext } from '@/mocks/slots'
import { toDateKey } from '@/utils/timezone'

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

function weeklyOverlaps(a: WeeklyAvailability, b: WeeklyAvailability): boolean {
  return a.dayOfWeek === b.dayOfWeek && toMinutes(a.startTime) < toMinutes(b.endTime) && toMinutes(b.startTime) < toMinutes(a.endTime)
}

function tenantAvailability(tenantId: string): WeeklyAvailability[] {
  return getDb().availabilities.filter((a) => a.tenantId === tenantId)
}

function tenantOverrides(tenantId: string) {
  return getDb()
    .overrides.filter((o) => o.tenantId === tenantId)
    .toSorted((a, b) => (a.date < b.date ? -1 : 1))
}

export const availabilityHandlers = [
  /* ------------------------------ weekly ------------------------------ */

  http.get('/api/v1/availability/weekly', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    return ok(tenantAvailability(auth.ctx.user.tenantId ?? ''))
  }),

  http.post('/api/v1/availability/weekly', async ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    if (!auth.ctx.tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const body = (await request.json()) as WeeklyAvailabilityInput
    const tenantId = auth.ctx.tenant.id
    if (body.dayOfWeek < 0 || body.dayOfWeek > 6) {
      return fail(400, 'INVALID_DAY', 'Day of week must be 0–6.')
    }
    const start = toMinutes(body.startTime)
    const end = toMinutes(body.endTime)
    if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) {
      return fail(400, 'INVALID_TIME', 'Start must be before end.')
    }
    if (end - start < 15) {
      return fail(400, 'INVALID_TIME', 'A time block must be at least 15 minutes.')
    }

    const entry: WeeklyAvailability = {
      id: uid('avail'),
      tenantId,
      dayOfWeek: body.dayOfWeek,
      startTime: body.startTime,
      endTime: body.endTime,
      isActive: body.isActive ?? true,
    }
    const others = tenantAvailability(tenantId)
    if (others.some((o) => weeklyOverlaps(o, entry))) {
      return fail(409, 'OVERLAP', 'That time block overlaps an existing block for the same day.')
    }

    getDb().availabilities.push(entry)
    saveDb()
    return ok(entry)
  }),

  http.patch('/api/v1/availability/weekly/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const id = String(params.id)
    const body = (await request.json()) as Partial<WeeklyAvailabilityInput>
    const db = getDb()
    const entry = db.availabilities.find((a) => a.id === id && a.tenantId === auth.ctx.user.tenantId)
    if (!entry) return fail(404, 'NOT_FOUND', 'Availability block not found.')

    const next: WeeklyAvailability = {
      ...entry,
      dayOfWeek: body.dayOfWeek ?? entry.dayOfWeek,
      startTime: body.startTime ?? entry.startTime,
      endTime: body.endTime ?? entry.endTime,
      isActive: body.isActive ?? entry.isActive,
    }
    const start = toMinutes(next.startTime)
    const end = toMinutes(next.endTime)
    if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) {
      return fail(400, 'INVALID_TIME', 'Start must be before end.')
    }
    const others = tenantAvailability(auth.ctx.user.tenantId ?? '').filter((o) => o.id !== id)
    if (others.some((o) => weeklyOverlaps(o, next))) {
      return fail(409, 'OVERLAP', 'That time block overlaps an existing block for the same day.')
    }

    Object.assign(entry, next)
    saveDb()
    return ok(entry)
  }),

  http.delete('/api/v1/availability/weekly/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const id = String(params.id)
    const db = getDb()
    const index = db.availabilities.findIndex(
      (a) => a.id === id && a.tenantId === auth.ctx.user.tenantId,
    )
    if (index === -1) return fail(404, 'NOT_FOUND', 'Availability block not found.')
    db.availabilities.splice(index, 1)
    saveDb()
    return ok({ ok: true })
  }),

  /* ------------------------------ overrides ------------------------------ */

  http.get('/api/v1/availability/overrides', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    return ok(tenantOverrides(auth.ctx.user.tenantId ?? ''))
  }),

  http.post('/api/v1/availability/overrides', async ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    if (!auth.ctx.tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const body = (await request.json()) as AvailabilityOverrideInput
    const tenantId = auth.ctx.tenant.id
    const tz = auth.ctx.tenant.profile.timezone

    const today = toDateKey(new Date(), tz)
    if (body.date < today) {
      return fail(400, 'PAST_DATE', 'Overrides must be for today or a future date.')
    }

    if (body.type === 'SPECIAL_HOURS' && (!body.startTime || !body.endTime)) {
      return fail(400, 'INVALID_TIME', 'Special hours need a start and end time.')
    }

    const override = {
      id: uid('ovr'),
      tenantId,
      date: body.date,
      type: body.type,
      startTime: body.type === 'SPECIAL_HOURS' ? (body.startTime ?? null) : null,
      endTime: body.type === 'SPECIAL_HOURS' ? (body.endTime ?? null) : null,
      reason: body.reason ?? '',
    }

    getDb().overrides.push(override)
    saveDb()
    return ok(override)
  }),

  http.patch('/api/v1/availability/overrides/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const id = String(params.id)
    const body = (await request.json()) as Partial<AvailabilityOverrideInput>
    const db = getDb()
    const override = db.overrides.find((o) => o.id === id && o.tenantId === auth.ctx.user.tenantId)
    if (!override) return fail(404, 'NOT_FOUND', 'Override not found.')

    const tz = auth.ctx.tenant?.profile.timezone ?? 'UTC'
    const date = body.date ?? override.date
    const today = toDateKey(new Date(), tz)
    if (date < today) return fail(400, 'PAST_DATE', 'Overrides must be for today or a future date.')

    if (body.type !== undefined) override.type = body.type
    if (body.date !== undefined) override.date = body.date
    if (body.reason !== undefined) override.reason = body.reason
    override.startTime = override.type === 'SPECIAL_HOURS' ? (body.startTime ?? override.startTime) : null
    override.endTime = override.type === 'SPECIAL_HOURS' ? (body.endTime ?? override.endTime) : null

    saveDb()
    return ok(override)
  }),

  http.delete('/api/v1/availability/overrides/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const id = String(params.id)
    const db = getDb()
    const index = db.overrides.findIndex(
      (o) => o.id === id && o.tenantId === auth.ctx.user.tenantId,
    )
    if (index === -1) return fail(404, 'NOT_FOUND', 'Override not found.')
    db.overrides.splice(index, 1)
    saveDb()
    return ok({ ok: true })
  }),

  /* ------------------------------ slots ------------------------------ */

  http.get('/api/v1/availability/slots', ({ request }) => {
    const auth = requireAuth(request)
    if (!auth.ok) return auth.response
    const tenant = auth.ctx.tenant
    if (!tenant) return fail(404, 'TENANT_NOT_FOUND', 'Business profile not found.')

    const url = new URL(request.url)
    const serviceId = url.searchParams.get('service_id')
    const startDate = url.searchParams.get('start_date')
    const endDate = url.searchParams.get('end_date')
    if (!serviceId || !startDate || !endDate) {
      return fail(400, 'MISSING_PARAMS', 'service_id, start_date and end_date are required.')
    }

    const db = getDb()
    const service = db.services.find(
      (s) => s.id === serviceId && s.tenantId === tenant.id && s.isActive,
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

    const days = generateAvailableDays(
      ctx,
      startDate,
      endDate,
      tenantAvailability(tenant.id),
      tenantOverrides(tenant.id),
      service,
      appointments,
    )

    const payload: SlotsResponse = { serviceId, startDate, endDate, days }
    return ok(payload)
  }),
]
