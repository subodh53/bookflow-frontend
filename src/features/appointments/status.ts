import type { AppointmentStatus, PaymentStatus } from '@/lib/api-types'

export const APPOINTMENT_STATUS_BADGES: Record<AppointmentStatus, 'default' | 'secondary' | 'outline' | 'destructive' | 'success'> = {
  CONFIRMED: 'success',
  PENDING_PAYMENT: 'outline',
  COMPLETED: 'secondary',
  CANCELLED: 'destructive',
  NO_SHOW: 'destructive',
}

export const PAYMENT_STATUS_BADGES: Record<PaymentStatus, 'default' | 'secondary' | 'outline' | 'destructive' | 'success'> = {
  PENDING: 'outline',
  PARTIALLY_PAID: 'secondary',
  PAID: 'success',
  REFUNDED: 'secondary',
}

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  CONFIRMED: 'Confirmed',
  PENDING_PAYMENT: 'Awaiting payment',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No show',
}
