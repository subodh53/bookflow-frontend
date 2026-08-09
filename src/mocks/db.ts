import type {
  Appointment,
  AvailabilityOverride,
  BookingSettings,
  BusinessProfile,
  Customer,
  NotificationPreferences,
  Payment,
  Service,
  SubscriptionPlan,
  UserRole,
  WeeklyAvailability,
} from '@/lib/api-types'
import { toDateKey, zonedDateTimeToUtc } from '@/utils/timezone'

/**
 * Mock database. Persists to localStorage so a dev server restart keeps state.
 * This mirrors the relational backend: tenants (businesses), users, services,
 * weekly availability, overrides, appointments, customers, payments.
 *
 * NOTE: passwords are stored in plain text ONLY because this is a throwaway
 * mock. The real backend hashes with argon2 — never do this in production.
 */

export interface UserRecord {
  id: string
  tenantId: string | null
  email: string
  name: string
  role: UserRole
  password: string
  timezone: string
}

export interface TenantRecord {
  id: string
  profile: BusinessProfile
  settings: BookingSettings
  subscription: {
    plan: SubscriptionPlan
    status: 'ACTIVE' | 'DISABLED' | 'SUSPENDED'
  }
}

interface AppointmentRecord {
  id: string
  tenantId: string
  serviceId: string
  customerId: string
  start: string
  end: string
  status: Appointment['status']
  paymentStatus: Payment['status']
  amountCents: number
  currency: string
  notes: string
  source: Appointment['source']
  createdAt: string
}

export interface DbSchema {
  version: 1
  tenants: TenantRecord[]
  users: UserRecord[]
  services: Service[]
  availabilities: WeeklyAvailability[]
  overrides: AvailabilityOverride[]
  appointments: AppointmentRecord[]
  customers: Customer[]
  payments: Payment[]
  /** tenantId → preferences */
  notifications: Record<string, NotificationPreferences>
  /** sessionId → userId */
  sessions: Record<string, string>
}

const STORAGE_KEY = 'bookflow-mock-db-v1'
export const DEMO_EMAIL = 'demo@lumiere.test'
export const DEMO_PASSWORD = 'demo1234'
export const SUPER_ADMIN_EMAIL = 'admin@bookflow.app'
export const SUPER_ADMIN_PASSWORD = 'admin1234'

export function uid(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`
}

/* ------------------------------------------------------------------ */
/* Seed                                                               */
/* ------------------------------------------------------------------ */

const DEMO_TZ = 'America/New_York'

function dateKeyOffset(days: number): string {
  return toDateKey(new Date(Date.now() + days * 86_400_000), DEMO_TZ)
}

function atWallTime(dateKey: string, hhmm: string): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const [h, min] = hhmm.split(':').map(Number)
  return zonedDateTimeToUtc(DEMO_TZ, y ?? 0, m ?? 1, d ?? 1, h ?? 9, min ?? 0).toISOString()
}

function createSeed(): DbSchema {
  const tenantId = 'tnt_demo'
  const now = new Date().toISOString()

  const profile: BusinessProfile = {
    id: tenantId,
    name: 'Lumière Barbers',
    ownerName: 'Maya Reyes',
    email: 'demo@lumiere.test',
    phone: '+1 (212) 555-0142',
    address: '41 Hudson Street, New York, NY',
    timezone: DEMO_TZ,
    slug: 'lumiere',
    tagline: 'A sharp cut, on your time.',
    description: 'Neighborhood barber studio. Walk in relaxed, walk out sharp.',
    logoUrl: null,
    setupComplete: true,
    publishedAt: now,
    createdAt: now,
  }

  const settings: BookingSettings = {
    slotIntervalMinutes: 30,
    minNoticeMinutes: 60,
    maxAdvanceDays: 60,
    defaultBufferMinutes: 0,
    requirePaymentForBooking: false,
  }

  const services: Service[] = [
    {
      id: 'svc_cut',
      tenantId,
      name: 'Signature Cut',
      description: 'Consultation, wash, and a precision cut.',
      durationMinutes: 45,
      priceCents: 4000,
      currency: 'USD',
      bufferMinutes: 0,
      paymentPolicy: 'NONE',
      partialPaymentPercentage: 0,
      isActive: true,
      isVisibleOnBookingPage: true,
      sortOrder: 1,
      createdAt: now,
    },
    {
      id: 'svc_fade',
      tenantId,
      name: 'Skin Fade',
      description: 'Clean fade with neck shave and hot towel finish.',
      durationMinutes: 30,
      priceCents: 3000,
      currency: 'USD',
      bufferMinutes: 0,
      paymentPolicy: 'NONE',
      partialPaymentPercentage: 0,
      isActive: true,
      isVisibleOnBookingPage: true,
      sortOrder: 2,
      createdAt: now,
    },
    {
      id: 'svc_beard',
      tenantId,
      name: 'Beard Sculpt',
      description: 'Lineup, trim, and conditioning oil.',
      durationMinutes: 30,
      priceCents: 2500,
      currency: 'USD',
      bufferMinutes: 0,
      paymentPolicy: 'NONE',
      partialPaymentPercentage: 0,
      isActive: true,
      isVisibleOnBookingPage: true,
      sortOrder: 3,
      createdAt: now,
    },
    {
      id: 'svc_combo',
      tenantId,
      name: 'Cut + Beard Combo',
      description: 'Signature cut plus a full beard sculpt.',
      durationMinutes: 75,
      priceCents: 6000,
      currency: 'USD',
      bufferMinutes: 5,
      paymentPolicy: 'NONE',
      partialPaymentPercentage: 0,
      isActive: true,
      isVisibleOnBookingPage: true,
      sortOrder: 4,
      createdAt: now,
    },
  ]

  const availabilities: WeeklyAvailability[] = [1, 2, 3, 4, 5].map((day) => ({
    id: uid('avail'),
    tenantId,
    dayOfWeek: day,
    startTime: '09:00',
    endTime: '18:00',
    isActive: true,
  }))
  availabilities.push({
    id: uid('avail'),
    tenantId,
    dayOfWeek: 6,
    startTime: '09:00',
    endTime: '14:00',
    isActive: true,
  })

  const overrides: AvailabilityOverride[] = [
    {
      id: uid('ovr'),
      tenantId,
      date: dateKeyOffset(14),
      type: 'CLOSED',
      startTime: null,
      endTime: null,
      reason: 'Staff training day',
    },
  ]

  const customers: Customer[] = [
    {
      id: 'cus_jordan',
      tenantId,
      name: 'Jordan Ellis',
      email: 'jordan.ellis@example.com',
      phone: '+1 (212) 555-0177',
      notes: 'Prefers the door-side chair.',
      createdAt: now,
    },
    {
      id: 'cus_priya',
      tenantId,
      name: 'Priya Nair',
      email: 'priya.nair@example.com',
      phone: '+1 (917) 555-0129',
      notes: '',
      createdAt: now,
    },
    {
      id: 'cus_marcus',
      tenantId,
      name: 'Marcus Webb',
      email: 'marcus.webb@example.com',
      phone: '+1 (646) 555-0133',
      notes: '',
      createdAt: now,
    },
  ]

  const mk = (
    id: string,
    serviceId: string,
    customerId: string,
    startIso: string,
    status: Appointment['status'],
    source: Appointment['source'] = 'BOOKING_PAGE',
  ): AppointmentRecord => {
    const service = services.find((s) => s.id === serviceId)
    if (!service) throw new Error(`seed missing service ${serviceId}`)
    const start = new Date(startIso)
    const end = new Date(start.getTime() + service.durationMinutes * 60_000)
    return {
      id,
      tenantId,
      serviceId,
      customerId,
      start: start.toISOString(),
      end: end.toISOString(),
      status,
      paymentStatus: status === 'COMPLETED' ? 'PAID' : 'PENDING',
      amountCents: service.priceCents,
      currency: service.currency,
      notes: '',
      source,
      createdAt: start.toISOString(),
    }
  }

  const yesterday = dateKeyOffset(-1)
  const twoDaysAgo = dateKeyOffset(-2)
  const tomorrow = dateKeyOffset(1)

  const appointments: AppointmentRecord[] = [
    // Today — upcoming, seeded relative to now so they always show.
    mk('apt_today_1', 'svc_cut', 'cus_jordan', new Date(Date.now() + 2 * 3_600_000).toISOString(), 'CONFIRMED'),
    mk('apt_today_2', 'svc_beard', 'cus_marcus', new Date(Date.now() + 4 * 3_600_000).toISOString(), 'CONFIRMED'),
    // History.
    mk('apt_yesterday', 'svc_fade', 'cus_priya', atWallTime(yesterday, '10:30'), 'COMPLETED'),
    mk('apt_two_days_1', 'svc_cut', 'cus_jordan', atWallTime(twoDaysAgo, '14:00'), 'COMPLETED'),
    mk('apt_two_days_2', 'svc_combo', 'cus_marcus', atWallTime(twoDaysAgo, '11:00'), 'NO_SHOW'),
    // Tomorrow.
    mk('apt_tomorrow', 'svc_combo', 'cus_priya', atWallTime(tomorrow, '13:00'), 'CONFIRMED'),
  ]

  const payments: Payment[] = appointments
    .filter((a) => a.paymentStatus === 'PAID')
    .map((a) => ({
      id: uid('pay'),
      tenantId,
      appointmentId: a.id,
      amountCents: a.amountCents,
      currency: a.currency,
      status: 'PAID',
      method: 'CARD',
      createdAt: a.createdAt,
    }))

  const defaultPrefs: NotificationPreferences = {
    BOOKING_CONFIRMED: ['EMAIL', 'WHATSAPP'],
    BOOKING_CANCELLED: ['EMAIL'],
    BOOKING_RESCHEDULED: ['EMAIL'],
    REMINDER: ['EMAIL', 'WHATSAPP'],
    BUSINESS_ALERT: ['EMAIL'],
  }

  return {
    version: 1,
    tenants: [
      {
        id: tenantId,
        profile,
        settings,
        subscription: { plan: 'FREE', status: 'ACTIVE' },
      },
    ],
    users: [
      {
        id: 'usr_demo',
        tenantId,
        email: DEMO_EMAIL,
        name: 'Maya Reyes',
        role: 'OWNER',
        password: DEMO_PASSWORD,
        timezone: DEMO_TZ,
      },
      {
        id: 'usr_admin',
        tenantId: null,
        email: SUPER_ADMIN_EMAIL,
        name: 'BookFlow Admin',
        role: 'SUPER_ADMIN',
        password: SUPER_ADMIN_PASSWORD,
        timezone: 'UTC',
      },
    ],
    services,
    availabilities,
    overrides,
    appointments,
    customers,
    payments,
    notifications: { [tenantId]: defaultPrefs },
    sessions: {},
  }
}

/* ------------------------------------------------------------------ */
/* Store                                                              */
/* ------------------------------------------------------------------ */

let db: DbSchema = load()

function load(): DbSchema {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as DbSchema
      if (parsed.version === 1) return parsed
    }
  } catch {
    // Fall through to fresh seed (e.g. localStorage unavailable).
  }
  const seeded = createSeed()
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded))
  } catch {
    // Persistence is best-effort.
  }
  return seeded
}

export function getDb(): DbSchema {
  return db
}

export function saveDb(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
  } catch {
    // Best-effort persistence.
  }
}

export function resetDb(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
  db = createSeed()
}

export function setDb(next: DbSchema): void {
  db = next
}

export function findTenantBySlug(slug: string): TenantRecord | null {
  return db.tenants.find((t) => t.profile.slug === slug) ?? null
}

export function findTenantById(id: string): TenantRecord | null {
  return db.tenants.find((t) => t.id === id) ?? null
}

export function toPublicAppointment(record: AppointmentRecord): Appointment {
  const service = db.services.find((s) => s.id === record.serviceId)
  const customer = db.customers.find((c) => c.id === record.customerId)
  if (!service || !customer) throw new Error(`appointment ${record.id} references missing data`)
  return {
    ...record,
    service,
    customer,
  }
}
