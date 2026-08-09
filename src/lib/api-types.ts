/**
 * BookFlow API contract — the typed source of truth shared by the UI and the
 * MSW mock layer. When the real backend ships it must conform to these shapes;
 * the UI never changes.
 *
 * Conventions:
 * - Monetary values are integer cents (`priceCents`), currency is ISO 4217.
 * - Times: wall-clock times are "HH:mm" (24h); instants are ISO 8601.
 * - Dates are "YYYY-MM-DD" interpreted in the business timezone.
 * - All `/api/v1` responses use `{ success, data }` or `{ success, error }`.
 */

export const SERVICE_PAYMENT_POLICIES = ['NONE', 'PARTIAL', 'FULL'] as const
export type ServicePaymentPolicy = (typeof SERVICE_PAYMENT_POLICIES)[number]

export const APPOINTMENT_STATUSES = [
  'PENDING_PAYMENT',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
] as const
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number]

export const PAYMENT_STATUSES = [
  'PENDING',
  'PARTIALLY_PAID',
  'PAID',
  'REFUNDED',
] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export const OVERRIDE_TYPES = [
  'HOLIDAY',
  'LEAVE',
  'SPECIAL_HOURS',
  'CLOSED',
] as const
export type OverrideType = (typeof OVERRIDE_TYPES)[number]

export const USER_ROLES = ['OWNER', 'STAFF', 'SUPER_ADMIN'] as const
export type UserRole = (typeof USER_ROLES)[number]

export const APPOINTMENT_SOURCES = ['BOOKING_PAGE', 'MANUAL'] as const
export type AppointmentSource = (typeof APPOINTMENT_SOURCES)[number]

export const NOTIFICATION_EVENTS = [
  'BOOKING_CONFIRMED',
  'BOOKING_CANCELLED',
  'BOOKING_RESCHEDULED',
  'REMINDER',
  'BUSINESS_ALERT',
] as const
export type NotificationEvent = (typeof NOTIFICATION_EVENTS)[number]

export const NOTIFICATION_CHANNELS = ['EMAIL', 'WHATSAPP'] as const
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number]

export const SUBSCRIPTION_PLANS = ['FREE', 'STARTER', 'PRO', 'ENTERPRISE'] as const
export type SubscriptionPlan = (typeof SUBSCRIPTION_PLANS)[number]

/* ------------------------------------------------------------------ */
/* Envelope                                                           */
/* ------------------------------------------------------------------ */

export interface ApiErrorBody {
  code: string
  message: string
  details?: Record<string, unknown>
}

export interface ApiErrorEnvelope {
  success: false
  error: ApiErrorBody
}

export interface ApiSuccessEnvelope<T> {
  success: true
  data: T
}

export type ApiEnvelope<T> = ApiSuccessEnvelope<T> | ApiErrorEnvelope

export interface ListResponse<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

/* ------------------------------------------------------------------ */
/* Business                                                           */
/* ------------------------------------------------------------------ */

export interface BusinessProfile {
  id: string
  name: string
  ownerName: string
  email: string
  phone: string
  address: string
  timezone: string
  slug: string
  tagline: string
  description: string
  logoUrl: string | null
  setupComplete: boolean
  publishedAt: string | null
  createdAt: string
}

export interface BookingSettings {
  slotIntervalMinutes: number
  minNoticeMinutes: number
  maxAdvanceDays: number
  defaultBufferMinutes: number
  requirePaymentForBooking: boolean
}

/* ------------------------------------------------------------------ */
/* Catalog                                                            */
/* ------------------------------------------------------------------ */

export interface Service {
  id: string
  tenantId: string
  name: string
  description: string
  durationMinutes: number
  priceCents: number
  currency: string
  bufferMinutes: number
  paymentPolicy: ServicePaymentPolicy
  partialPaymentPercentage: number
  isActive: boolean
  isVisibleOnBookingPage: boolean
  sortOrder: number
  createdAt: string
}

export interface ServiceInput {
  name: string
  description: string
  durationMinutes: number
  priceCents: number
  currency: string
  bufferMinutes: number
  paymentPolicy: ServicePaymentPolicy
  partialPaymentPercentage: number
  isActive: boolean
  isVisibleOnBookingPage: boolean
  sortOrder: number
}

/* ------------------------------------------------------------------ */
/* Availability                                                       */
/* ------------------------------------------------------------------ */

export interface WeeklyAvailability {
  id: string
  tenantId: string
  /** 0 = Sunday … 6 = Saturday */
  dayOfWeek: number
  /** 24h wall clock, e.g. "09:00" */
  startTime: string
  endTime: string
  isActive: boolean
}

export interface WeeklyAvailabilityInput {
  dayOfWeek: number
  startTime: string
  endTime: string
  isActive: boolean
}

export interface AvailabilityOverride {
  id: string
  tenantId: string
  /** YYYY-MM-DD in business timezone */
  date: string
  type: OverrideType
  startTime: string | null
  endTime: string | null
  reason: string
}

export interface AvailabilityOverrideInput {
  date: string
  type: OverrideType
  startTime: string | null
  endTime: string | null
  reason: string
}

export interface Slot {
  /** ISO 8601 instant */
  start: string
  end: string
  available: boolean
}

export interface SlotsDay {
  /** YYYY-MM-DD in business timezone */
  date: string
  slots: Slot[]
}

export interface SlotsResponse {
  serviceId: string
  startDate: string
  endDate: string
  days: SlotsDay[]
}

/* ------------------------------------------------------------------ */
/* Customers                                                          */
/* ------------------------------------------------------------------ */

export interface Customer {
  id: string
  tenantId: string
  name: string
  email: string
  phone: string
  notes: string
  createdAt: string
}

export interface CustomerWithStats extends Customer {
  appointmentCount: number
  lastVisit: string | null
}

/* ------------------------------------------------------------------ */
/* Appointments                                                       */
/* ------------------------------------------------------------------ */

export interface Appointment {
  id: string
  tenantId: string
  serviceId: string
  customerId: string
  /** Denormalized for list rendering */
  customer: Customer
  service: Service
  start: string
  end: string
  status: AppointmentStatus
  paymentStatus: PaymentStatus
  amountCents: number
  currency: string
  notes: string
  source: AppointmentSource
  createdAt: string
}

export interface AppointmentInput {
  serviceId: string
  start: string
  customer: {
    name: string
    email: string
    phone: string
    notes?: string
  }
}

export interface AppointmentFilters {
  from?: string
  to?: string
  status?: AppointmentStatus
  serviceId?: string
  search?: string
  page?: number
  pageSize?: number
}

export interface RescheduleInput {
  start: string
}

export interface CreatePaymentLinkInput {
  appointmentId: string
}

/* ------------------------------------------------------------------ */
/* Payments                                                           */
/* ------------------------------------------------------------------ */

export interface Payment {
  id: string
  tenantId: string
  appointmentId: string
  amountCents: number
  currency: string
  status: PaymentStatus
  method: 'CARD' | 'CASH' | 'LINK'
  createdAt: string
}

/* ------------------------------------------------------------------ */
/* Public booking                                                     */
/* ------------------------------------------------------------------ */

export interface PublicBusiness {
  profile: BusinessProfile
  settings: BookingSettings
  services: Service[]
}

export interface BookingRequest {
  serviceId: string
  start: string
  name: string
  email: string
  phone: string
  notes?: string
}

export interface BookingResult {
  appointmentId: string
  paymentUrl: string | null
}

/* ------------------------------------------------------------------ */
/* Auth                                                               */
/* ------------------------------------------------------------------ */

export interface AuthUser {
  id: string
  tenantId: string | null
  email: string
  name: string
  role: UserRole
}

export interface AuthSession {
  user: AuthUser
  business: BusinessProfile | null
}

export interface RegisterInput {
  businessName: string
  ownerName: string
  email: string
  password: string
  timezone: string
}

export interface LoginInput {
  email: string
  password: string
}

export interface MeResponse {
  user: AuthUser
  business: BusinessProfile | null
}

/* ------------------------------------------------------------------ */
/* Dashboard & analytics                                              */
/* ------------------------------------------------------------------ */

export interface DashboardOverview {
  todayCount: number
  todayCompleted: number
  upcomingCount: number
  revenueToday: number
  revenueWeek: number
  totalCustomers: number
  upcomingAppointments: Appointment[]
}

export interface TrendPoint {
  date: string
  bookings: number
  completed: number
  cancelled: number
  noShow: number
  revenueCents: number
}

export interface AnalyticsBookings {
  total: number
  confirmed: number
  completed: number
  cancelled: number
  noShow: number
}

export interface AnalyticsRevenue {
  totalCents: number
  paidCents: number
  pendingCents: number
  refundedCents: number
  byStatus: Record<PaymentStatus, number>
}

/* ------------------------------------------------------------------ */
/* Notifications                                                      */
/* ------------------------------------------------------------------ */

export type NotificationPreferences = Record<NotificationEvent, NotificationChannel[]>

export type NotificationPreferencesInput = Partial<Record<NotificationEvent, NotificationChannel[]>>

/* ------------------------------------------------------------------ */
/* Admin                                                              */
/* ------------------------------------------------------------------ */

export interface AdminBusinessRow {
  id: string
  name: string
  email: string
  ownerName: string
  slug: string
  plan: SubscriptionPlan
  status: 'ACTIVE' | 'DISABLED' | 'SUSPENDED'
  setupComplete: boolean
  appointmentCount: number
  createdAt: string
}

export interface AdminMetrics {
  totalBusinesses: number
  activeBusinesses: number
  totalRevenueCents: number
  totalAppointments: number
  businessesThisMonth: number
  bookingsThisMonth: number
}
