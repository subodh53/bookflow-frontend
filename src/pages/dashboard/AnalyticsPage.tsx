import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Download } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import type { AnalyticsBookings, AnalyticsRevenue, TrendPoint } from '@/lib/api-types'
import { formatMoney } from '@/utils/format'
import { toDateKey } from '@/utils/timezone'

const RANGES: { days: number; label: string }[] = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
]

function rangeFor(days: number): { from: string; to: string } {
  const tz = 'UTC'
  const to = toDateKey(new Date(), tz)
  const fromDate = new Date(Date.now() - (days - 1) * 86_400_000)
  return { from: toDateKey(fromDate, tz), to }
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(30)

  const range = useMemo(() => rangeFor(days), [days])

  const trends = useQuery({
    queryKey: queryKeys.analytics.trends(days),
    queryFn: () => api.get<TrendPoint[]>('/analytics/trends', { days }),
  })

  const bookings = useQuery({
    queryKey: queryKeys.analytics.bookings(range.from, range.to),
    queryFn: () =>
      api.get<AnalyticsBookings>('/analytics/bookings', {
        from: range.from,
        to: range.to,
      }),
  })

  const revenue = useQuery({
    queryKey: queryKeys.analytics.revenue(range.from, range.to),
    queryFn: () =>
      api.get<AnalyticsRevenue>('/analytics/revenue', {
        from: range.from,
        to: range.to,
      }),
  })

  const chartData = useMemo(
    () =>
      (trends.data ?? []).map((p) => ({
        date: p.date.slice(5),
        bookings: p.bookings,
        revenue: +(p.revenueCents / 100).toFixed(2),
      })),
    [trends.data],
  )

  const totalRevenue = revenue.data?.totalCents ?? 0
  const paidRevenue = revenue.data?.paidCents ?? 0

  const exportCsv = (): void => {
    void api
      .getText('/analytics/export', { from: range.from, to: range.to })
      .then((csv) => {
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `bookflow-analytics-${range.from}-${range.to}.csv`
        a.click()
        URL.revokeObjectURL(url)
      })
  }

  const stat = (label: string, value: string): { label: string; value: string } => ({ label, value })

  const stats = [
    stat('Total revenue', formatMoney(totalRevenue)),
    stat('Collected', formatMoney(paidRevenue)),
    stat('Pending', formatMoney(revenue.data?.pendingCents ?? 0)),
    stat('Appointments', String(bookings.data?.total ?? 0)),
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Analytics</h1>
          <p className="text-sm text-muted-foreground">How your ledger is doing, at a glance.</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RANGES.map((r) => (
                <SelectItem key={r.days} value={String(r.days)}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={exportCsv}>
            <Download className="size-4" /> Export CSV
          </Button>
        </div>
      </div>

      {/* Stat row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{s.label}</p>
              <p className="mt-1 font-display text-xl font-bold tracking-tight">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Trend chart */}
      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base tracking-tight">Bookings & revenue</CardTitle>
        </CardHeader>
        <CardContent>
          {trends.isPending ? (
            <Skeleton className="h-64 rounded-xl" />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={chartData} margin={{ left: -12, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-seal)" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="var(--color-seal)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} tickLine={false} axisLine={false} />
                <Tooltip
                  formatter={(value, name) => [
                    name === 'revenue' ? formatMoney(Number(value) * 100) : value,
                    name === 'revenue' ? 'Revenue' : 'Bookings',
                  ]}
                  contentStyle={{
                    background: 'var(--color-card)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Area type="monotone" dataKey="bookings" stroke="var(--color-ink)" strokeWidth={2} fill="transparent" />
                <Area type="monotone" dataKey="revenue" stroke="var(--color-seal)" strokeWidth={2} fill="url(#rev)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Booking breakdown */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-base tracking-tight">Bookings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {bookings.isPending ? (
              <Skeleton className="h-24 rounded-xl" />
            ) : bookings.data ? (
              [
                ['Confirmed', bookings.data.confirmed],
                ['Completed', bookings.data.completed],
                ['Cancelled', bookings.data.cancelled],
                ['No-show', bookings.data.noShow],
              ].map(([label, count]) => (
                <div key={String(label)} className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="font-mono">{String(count)}</span>
                </div>
              ))
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-display text-base tracking-tight">Payments</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {revenue.isPending ? (
              <Skeleton className="h-24 rounded-xl" />
            ) : revenue.data ? (
              <>
                {(
                  [
                    ['Paid', revenue.data.byStatus.PAID],
                    ['Partially paid', revenue.data.byStatus.PARTIALLY_PAID],
                    ['Pending', revenue.data.byStatus.PENDING],
                    ['Refunded', revenue.data.byStatus.REFUNDED],
                  ] as const
                ).map(([label, cents]) => (
                  <div key={label} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      {label}
                      {cents === 0 ? <Badge variant="muted">none</Badge> : null}
                    </span>
                    <span className="font-mono">{formatMoney(cents)}</span>
                  </div>
                ))}
              </>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
