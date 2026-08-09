import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import type {
  BookingRequest,
  BookingResult,
  PublicBusiness,
  SlotsResponse,
} from '@/lib/api-types'

export function usePublicBusiness(slug: string) {
  return useQuery({
    queryKey: queryKeys.business.public(slug),
    queryFn: () => api.get<PublicBusiness>(`/business/public/${slug}`),
    enabled: Boolean(slug),
    staleTime: 5 * 60 * 1000,
  })
}

export function usePublicSlots(
  slug: string,
  serviceId: string | null,
  startDate: string,
  endDate: string,
) {
  return useQuery({
    queryKey: queryKeys.business.slots(slug, serviceId ?? 'none', startDate, endDate),
    queryFn: () =>
      api.get<SlotsResponse>(
        `/business/public/${slug}/slots`,
        { service_id: serviceId, start_date: startDate, end_date: endDate },
      ),
    enabled: Boolean(slug && serviceId && startDate && endDate),
    staleTime: 60 * 1000,
  })
}

export function useBookAppointment(slug: string) {
  const navigate = useNavigate()
  return useMutation({
    mutationFn: (input: BookingRequest & { slug: string }) =>
      api.post<BookingResult>('/public/appointments', input),
    onSuccess: (result) => {
      if (result.paymentUrl) {
        navigate(result.paymentUrl, { replace: true })
      } else {
        navigate(`/booking/${slug}/confirm/${result.appointmentId}`, { replace: true })
      }
    },
  })
}
