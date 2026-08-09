import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, CalendarClock, Users2, Wallet } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { useAuth } from '@/providers/AuthProvider'
import { cn } from '@/lib/cn'
import type { Appointment, DashboardOverview } from '@/lib/api-types'
import { formatMoney } from '@/utils/format'
import { formatTimeInZone } from '@/utils/timezone'
import { APPOINTMENT_STATUS_BADGES } from '@/features/appointments/status'

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string
  value: string
  hint?: string
  icon: typeof Wallet
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            {label}
          </p>
          <p className="mt-1 font-display text-2xl font-bold tracking-tight">{value}</p>
          {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
        </div>
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-seal">
          <Icon className="size-4" />
        </div>
      </CardContent>
    </Card>
  )
}

function UpcomingRow({ appointment, timezone }: { appointment: Appointment; timezone: string }) {
  return (
    <Link
      to={`/dashboard/appointments?appointment=${appointment.id}`}
      className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-muted"
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="w-12 shrink-0 font-mono text-xs text-muted-foreground">
          {formatTimeInZone(appointment.start, timezone)}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{appointment.customer.name}</p>
          <p className="truncate text-xs text-muted-foreground">{appointment.service.name}</p>
        </div>
      </div>
      <Badge variant={APPOINTMENT_STATUS_BADGES[appointment.status]}>{appointment.status}</Badge>
    </Link>
  )
}

export default function DashboardOverviewPage() {
  const { business } = useAuth()
  const timezone = business?.timezone ?? 'UTC'

  const overview = useQuery({
    queryKey: queryKeys.dashboard.overview(),
    queryFn: () => api.get<DashboardOverview>('/dashboard/overview'),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-seal">Today's ledger</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight">
            {new Intl.DateTimeFormat('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            }).format(new Date())}
          </h1>
        </div>
        <Button asChild variant="outline">
          <Link to="/dashboard/appointments">
            View appointments <ArrowUpRight className="size-4" />
          </Link>
        </Button>
      </div>

      {overview.isPending ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : overview.isError ? null : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard
              label="Appointments today"
              value={String(overview.data.todayCount)}
              hint={`${overview.data.todayCompleted} completed`}
              icon={CalendarClock}
            />
            <StatCard
              label="Revenue today"
              value={formatMoney(overview.data.revenueToday)}
              hint="Paid so far"
              icon={Wallet}
            />
            <StatCard
              label="Revenue this week"
              value={formatMoney(overview.data.revenueWeek)}
              hint="Last 7 days"
              icon={Wallet}
            />
            <StatCard
              label="Customers"
              value={String(overview.data.totalCustomers)}
              hint={`${overview.data.upcomingCount} upcoming`}
              icon={Users2}
            />
          </div>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <CalendarClock className="size-4 text-seal" />
                Up next
              </CardTitle>
              <Link
                to="/dashboard/calendar"
                className="font-mono text-[11px] uppercase tracking-wide text-seal hover:underline"
              >
                Calendar
              </Link>
            </CardHeader>
            <Separator />
            <CardContent className="p-2">
              {overview.data.upcomingAppointments.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                  No upcoming appointments. Your clients can book via your page.
                </p>
              ) : (
                <div className={cn('divide-y divide-border')}>
                  {overview.data.upcomingAppointments.map((apt) => (
                    <UpcomingRow key={apt.id} appointment={apt} timezone={timezone} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
