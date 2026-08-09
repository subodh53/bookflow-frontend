import { useParams } from 'react-router'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { QRCodeSVG } from 'qrcode.react'
import { CalendarCheck2, CheckCircle2 } from 'lucide-react'
import { PublicPageHeader } from '@/components/booking/PublicPageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import type { Appointment } from '@/lib/api-types'
import { formatMoney } from '@/utils/format'
import { formatLongDateInZone, formatTimeInZone } from '@/utils/timezone'
import { usePublicBusiness } from '@/features/booking/query'

export default function ConfirmationPage() {
  const { slug = '', appointmentId = '' } = useParams()

  const business = usePublicBusiness(slug)
  const timezone = business.data?.profile.timezone ?? 'UTC'

  const appointment = useQuery({
    queryKey: ['public', 'appointment', appointmentId],
    queryFn: () => api.get<Appointment>(`/public/appointments/${appointmentId}`),
    enabled: Boolean(appointmentId),
    staleTime: 60 * 1000,
  })

  const name = business.data?.profile.name ?? 'This business'

  return (
    <div className="min-h-dvh bg-background pb-12">
      <PublicPageHeader name={name} tagline="See you soon" muted />

      <main className="mx-auto w-full max-w-lg px-5 py-8">
        <div className="mb-6 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-seal/10 text-seal">
            <CheckCircle2 className="size-7" />
          </div>
          <h2 className="mt-3 font-display text-2xl font-bold tracking-tight">You're booked</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            A confirmation was sent to your email.
          </p>
        </div>

        {appointment.isPending ? (
          <Skeleton className="h-64 rounded-xl" />
        ) : appointment.isError || !appointment.data ? (
          <Card>
            <CardContent className="p-6 text-center text-sm text-muted-foreground">
              <p>We couldn't load the booking summary.</p>
              <p className="mt-1 font-mono text-xs">Reference: {appointmentId}</p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="space-y-4 p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-bold tracking-tight">
                    {appointment.data.service.name}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {formatLongDateInZone(appointment.data.start, timezone)}
                    <br />
                    at {formatTimeInZone(appointment.data.start, timezone)} ·{' '}
                    {appointment.data.service.durationMinutes} min
                  </p>
                </div>
                <p className="shrink-0 font-display text-lg font-bold">
                  {formatMoney(appointment.data.amountCents, appointment.data.currency)}
                </p>
              </div>

              <div className="flex items-center gap-3 rounded-lg bg-secondary px-4 py-3">
                <CalendarCheck2 className="size-5 shrink-0 text-seal" />
                <div className="text-sm">
                  <p className="font-medium">For {appointment.data.customer.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {appointment.data.status === 'CONFIRMED'
                      ? 'Confirmed'
                      : 'Awaiting payment'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border border-dashed border-border p-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                    Show at the door
                  </p>
                  <p className="mt-1 font-mono text-xs">{appointment.data.id}</p>
                </div>
                <QRCodeSVG value={appointment.data.id} size={64} fgColor="var(--color-ink)" />
              </div>
            </CardContent>
          </Card>
        )}

        <div className="mt-6 flex justify-center">
          <Button asChild variant="outline">
            <Link to={`/booking/${slug}`}>Book another appointment</Link>
          </Button>
        </div>
      </main>
    </div>
  )
}
