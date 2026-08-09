import type {
  Appointment,
  AvailabilityOverride,
  Service,
  SlotsDay,
  Slot,
  WeeklyAvailability,
} from '@/lib/api-types'
import {
  dateKeyToZonedDate,
  parseWallTime,
  toDateKey,
  zonedDateTimeToUtc,
} from '@/utils/timezone'

/**
 * Server-side slot generation (simulated in the mock layer).
 *
 * Business rules enforced here:
 *  1. Overrides always win over the weekly schedule.
 *  2. Slots are stepped by the business slot interval and must fully fit the
 *     service duration inside the window.
 *  3. Slots respect min-notice and max-advance booking rules.
 *  4. A slot is unavailable when it overlaps a confirmed (or pending-payment)
 *     appointment, accounting for the service buffer.
 */

export interface SlotContext {
  timezone: string
  slotIntervalMinutes: number
  minNoticeMinutes: number
  maxAdvanceDays: number
  defaultBufferMinutes: number
}

interface BlockingAppointment {
  startMs: number
  endMs: number
  bufferMinutes: number
}

interface DayWindow {
  startMinutes: number
  endMinutes: number
}

function dayOfWeek(dateKey: string): number {
  const date = dateKeyToZonedDate(dateKey, 'UTC')
  return date.getUTCDay()
}

function resolveWindow(
  dateKey: string,
  weekly: WeeklyAvailability[],
  override: AvailabilityOverride | null,
): DayWindow | null {
  if (override) {
    if (override.type === 'CLOSED' || override.type === 'HOLIDAY' || override.type === 'LEAVE') {
      return null
    }
    if (override.type === 'SPECIAL_HOURS') {
      if (!override.startTime || !override.endTime) return null
      const start = parseWallTime(override.startTime)
      const end = parseWallTime(override.endTime)
      return { startMinutes: start.hours * 60 + start.minutes, endMinutes: end.hours * 60 + end.minutes }
    }
    return null
  }

  const day = dayOfWeek(dateKey)
  const row = weekly.find((w) => w.dayOfWeek === day && w.isActive)
  if (!row) return null
  const start = parseWallTime(row.startTime)
  const end = parseWallTime(row.endTime)
  return { startMinutes: start.hours * 60 + start.minutes, endMinutes: end.hours * 60 + end.minutes }
}

function blockersFromAppointments(appointments: Appointment[]): BlockingAppointment[] {
  return appointments.map((a) => ({
    startMs: new Date(a.start).getTime(),
    endMs: new Date(a.end).getTime(),
    bufferMinutes: a.service.bufferMinutes,
  }))
}

function overlaps(
  startMs: number,
  endMs: number,
  bufferMs: number,
  blockers: BlockingAppointment[],
): boolean {
  return blockers.some(
    (b) => b.startMs < endMs + bufferMs && b.endMs + b.bufferMinutes * 60_000 > startMs,
  )
}

export function buildSlotsForDate(
  ctx: SlotContext,
  dateKey: string,
  weekly: WeeklyAvailability[],
  override: AvailabilityOverride | null,
  service: Service,
  nowMs: number,
  blockers: BlockingAppointment[],
): Slot[] {
  const window = resolveWindow(dateKey, weekly, override)
  if (!window) return []

  const [y, m, d] = dateKey.split('-').map(Number)
  if (!y || !m || !d) return []

  const durationMs = service.durationMinutes * 60_000
  const bufferMs =
    (service.bufferMinutes > 0 ? service.bufferMinutes : ctx.defaultBufferMinutes) * 60_000
  const minNoticeMs = ctx.minNoticeMinutes * 60_000
  const maxAdvanceMs = ctx.maxAdvanceDays * 86_400_000

  const slots: Slot[] = []
  for (let t = window.startMinutes; t + service.durationMinutes <= window.endMinutes; t += ctx.slotIntervalMinutes) {
    const start = zonedDateTimeToUtc(ctx.timezone, y, m, d, Math.floor(t / 60), t % 60)
    const startMs = start.getTime()
    const endMs = startMs + durationMs

    if (startMs < nowMs + minNoticeMs) continue
    if (startMs > nowMs + maxAdvanceMs) continue

    const available = !overlaps(startMs, endMs, bufferMs, blockers)
    slots.push({ start: new Date(startMs).toISOString(), end: new Date(endMs).toISOString(), available })
  }
  return slots
}

export function generateAvailableDays(
  ctx: SlotContext,
  startDateKey: string,
  endDateKey: string,
  weekly: WeeklyAvailability[],
  overrides: AvailabilityOverride[],
  service: Service,
  appointments: Appointment[],
  nowMs = Date.now(),
): SlotsDay[] {
  const blockers = blockersFromAppointments(appointments)
  const start = dateKeyToZonedDate(startDateKey, 'UTC')
  const end = dateKeyToZonedDate(endDateKey, 'UTC')
  const days: SlotsDay[] = []

  for (let day = new Date(start); day.getTime() <= end.getTime(); day = new Date(day.getTime() + 86_400_000)) {
    const dateKey = toDateKey(day, 'UTC')
    const override = overrides.find((o) => o.date === dateKey) ?? null
    const slots = buildSlotsForDate(ctx, dateKey, weekly, override, service, nowMs, blockers)
    if (slots.length === 0) continue
    if (!slots.some((s) => s.available)) continue
    days.push({ date: dateKey, slots })
  }
  return days
}
