import type { DbSchema, TenantRecord } from '@/mocks/db'
import type { Service } from '@/lib/api-types'
import { buildSlotsForDate, type SlotContext } from '@/mocks/slots'
import { toDateKey } from '@/utils/timezone'
import { toPublicAppointment } from '@/mocks/db'

export type SlotValidation =
  | { ok: true; startMs: number; endMs: number }
  | { ok: false; code: string; message: string }

/**
 * Validates that a requested start time is a real, bookable slot for the given
 * service. Enforces: weekly schedule + overrides, slot alignment, service fit,
 * min-notice, max-advance, and non-overlap with existing appointments.
 */
export function validateBookingSlot(
  tenant: TenantRecord,
  service: Service,
  startIso: string,
  db: DbSchema,
  opts?: { excludeAppointmentId?: string },
): SlotValidation {
  if (service.tenantId !== tenant.id) {
    return { ok: false, code: 'NOT_FOUND', message: 'Service not found.' }
  }

  const start = new Date(startIso)
  if (Number.isNaN(start.getTime())) {
    return { ok: false, code: 'INVALID_TIME', message: 'That start time is not valid.' }
  }

  const ctx: SlotContext = {
    timezone: tenant.profile.timezone,
    slotIntervalMinutes: tenant.settings.slotIntervalMinutes,
    minNoticeMinutes: tenant.settings.minNoticeMinutes,
    maxAdvanceDays: tenant.settings.maxAdvanceDays,
    defaultBufferMinutes: tenant.settings.defaultBufferMinutes,
  }

  const weekly = db.availabilities.filter((a) => a.tenantId === tenant.id)
  const overrides = db.overrides.filter((o) => o.tenantId === tenant.id)
  const appointments = db.appointments
    .filter(
      (a) =>
        a.tenantId === tenant.id &&
        (a.status === 'CONFIRMED' || a.status === 'PENDING_PAYMENT') &&
        a.id !== opts?.excludeAppointmentId,
    )
    .map(toPublicAppointment)

  const dateKey = toDateKey(start, ctx.timezone)
  const override = overrides.find((o) => o.date === dateKey) ?? null

  const slots = buildSlotsForDate(
    ctx,
    dateKey,
    weekly,
    override,
    service,
    Date.now(),
    appointments.map((a) => ({
      startMs: new Date(a.start).getTime(),
      endMs: new Date(a.end).getTime(),
      bufferMinutes: a.service.bufferMinutes,
    })),
  )

  const match = slots.find((s) => s.start === start.toISOString())
  if (!match) {
    return {
      ok: false,
      code: 'SLOT_UNAVAILABLE',
      message: 'That time is no longer available. Please pick another slot.',
    }
  }
  if (!match.available) {
    return {
      ok: false,
      code: 'SLOT_UNAVAILABLE',
      message: 'That time was just taken. Please pick another slot.',
    }
  }

  return { ok: true, startMs: new Date(match.start).getTime(), endMs: new Date(match.end).getTime() }
}
