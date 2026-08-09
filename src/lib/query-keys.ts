import type { AppointmentFilters } from '@/lib/api-types'

/**
 * Typed TanStack Query key factories. Every query key in the app is defined
 * here so invalidations stay consistent.
 */
export const queryKeys = {
  auth: {
    me: () => ['auth', 'me'] as const,
  },
  business: {
    profile: () => ['business', 'profile'] as const,
    settings: () => ['business', 'settings'] as const,
    notifications: () => ['business', 'notifications'] as const,
    public: (slug: string) => ['business', 'public', slug] as const,
    slots: (slug: string, serviceId: string, startDate: string, endDate: string) =>
      ['business', 'public', slug, 'slots', serviceId, startDate, endDate] as const,
  },
  services: {
    all: () => ['services', 'list'] as const,
    detail: (id: string) => ['services', 'detail', id] as const,
  },
  availability: {
    weekly: () => ['availability', 'weekly'] as const,
    overrides: () => ['availability', 'overrides'] as const,
    slots: (serviceId: string, startDate: string, endDate: string) =>
      ['availability', 'slots', serviceId, startDate, endDate] as const,
  },
  appointments: {
    list: (filters: AppointmentFilters) => ['appointments', 'list', filters] as const,
    detail: (id: string) => ['appointments', 'detail', id] as const,
    byRange: (from: string, to: string) => ['appointments', 'range', from, to] as const,
  },
  customers: {
    list: (search: string) => ['customers', 'list', search] as const,
    detail: (id: string) => ['customers', 'detail', id] as const,
  },
  payments: {
    list: (appointmentId?: string) => ['payments', 'list', appointmentId ?? 'all'] as const,
  },
  dashboard: {
    overview: () => ['dashboard', 'overview'] as const,
  },
  analytics: {
    trends: (days: number) => ['analytics', 'trends', days] as const,
    bookings: (from: string, to: string) => ['analytics', 'bookings', from, to] as const,
    revenue: (from: string, to: string) => ['analytics', 'revenue', from, to] as const,
  },
  admin: {
    businesses: (search: string) => ['admin', 'businesses', search] as const,
    metrics: () => ['admin', 'metrics'] as const,
  },
}
