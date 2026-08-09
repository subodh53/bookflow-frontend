import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { useAuth } from '@/providers/AuthProvider'
import { cn } from '@/lib/cn'
import type { Appointment, ListResponse } from '@/lib/api-types'
import { formatTimeInZone, toDateKey } from '@/utils/timezone'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function CalendarPage() {
  const { business } = useAuth()
  const timezone = business?.timezone ?? 'UTC'
  const todayKey = toDateKey(new Date(), timezone)

  const [cursor, setCursor] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })

  const range = useMemo(() => {
    const first = new Date(Date.UTC(cursor.year, cursor.month, 1))
    const firstKey = toDateKey(first, timezone)
    const last = new Date(Date.UTC(cursor.year, cursor.month + 1, 0))
    const lastKey = toDateKey(last, timezone)
    return { from: firstKey, to: lastKey }
  }, [cursor, timezone])

  const list = useQuery({
    queryKey: queryKeys.appointments.byRange(range.from, range.to),
    queryFn: () =>
      api.get<ListResponse<Appointment>>('/appointments', {
        from: range.from,
        to: range.to,
        page_size: 500,
      }),
  })

  const byDay = useMemo(() => {
    const map = new Map<string, Appointment[]>()
    for (const apt of list.data?.items ?? []) {
      const key = toDateKey(new Date(apt.start), timezone)
      const arr = map.get(key) ?? []
      arr.push(apt)
      map.set(key, arr)
    }
    return map
  }, [list.data, timezone])

  const cells = useMemo(() => {
    const firstDow = new Date(Date.UTC(cursor.year, cursor.month, 1)).getUTCDay()
    const daysInMonth = new Date(Date.UTC(cursor.year, cursor.month + 1, 0)).getUTCDate()
    const cellsArr: { dateKey: string | null; day: number; year: number; month: number }[] = []
    for (let i = 0; i < firstDow; i += 1) cellsArr.push({ dateKey: null, day: 0, year: cursor.year, month: cursor.month })
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dt = new Date(Date.UTC(cursor.year, cursor.month, d))
      cellsArr.push({ dateKey: toDateKey(dt, timezone), day: d, year: cursor.year, month: cursor.month })
    }
    return cellsArr
  }, [cursor, timezone])

  const selectedDay = useMemo(() => {
    const selected = [...byDay.entries()]
      .filter(([, apts]) => apts.some((a) => a.status === 'CONFIRMED' || a.status === 'PENDING_PAYMENT'))
      .sort((a, b) => a[0].localeCompare(b[0]))[0]
    return selected
  }, [byDay])

  const goToMonth = (offset: number): void => {
    const next = new Date(Date.UTC(cursor.year, cursor.month + offset, 1))
    setCursor({ year: next.getUTCFullYear(), month: next.getUTCMonth() })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Calendar</h1>
          <p className="text-sm text-muted-foreground">
            {new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(
              new Date(cursor.year, cursor.month, 15),
            )}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" onClick={() => goToMonth(-1)} aria-label="Previous month">
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => goToMonth(1)} aria-label="Next month">
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-3">
          <div className="grid grid-cols-7 gap-1">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-1 text-center font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                {d}
              </div>
            ))}
            {list.isPending
              ? Array.from({ length: 35 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-lg" />)
              : cells.map((cell, i) => {
                  if (!cell.dateKey) return <div key={`pad-${i}`} />
                  const apts = byDay.get(cell.dateKey) ?? []
                  const isToday = cell.dateKey === todayKey
                  const busy = apts.length > 0
                  return (
                    <div
                      key={cell.dateKey}
                      className={cn(
                        'flex min-h-16 flex-col gap-1 rounded-lg border p-1.5',
                        isToday ? 'border-seal bg-seal/5' : 'border-border bg-card',
                      )}
                    >
                      <span className={cn('font-mono text-xs', isToday ? 'font-bold text-seal' : 'text-muted-foreground')}>
                        {cell.day}
                      </span>
                      {apts.slice(0, 3).map((apt) => (
                        <Link
                          key={apt.id}
                          to={`/dashboard/appointments?appointment=${apt.id}`}
                          className="truncate rounded bg-secondary px-1 py-0.5 text-[10px] font-medium leading-tight hover:bg-secondary/70"
                          title={`${apt.customer.name} · ${apt.service.name}`}
                        >
                          {formatTimeInZone(apt.start, timezone)} {apt.customer.name.split(' ')[0]}
                        </Link>
                      ))}
                      {apts.length > 3 ? (
                        <span className="px-1 font-mono text-[10px] text-muted-foreground">
                          +{apts.length - 3} more
                        </span>
                      ) : null}
                      {!busy ? <span className="sr-only">No appointments</span> : null}
                    </div>
                  )
                })}
          </div>
        </CardContent>
      </Card>

      {selectedDay ? (
        <Card>
          <CardContent className="space-y-2 p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Next busy day · {selectedDay[0]}
            </p>
            {selectedDay[1]
              .slice(0, 6)
              .toSorted((a, b) => (a.start < b.start ? -1 : 1))
              .map((apt) => (
                <div key={apt.id} className="flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="w-14 font-mono text-xs text-muted-foreground">
                      {formatTimeInZone(apt.start, timezone)}
                    </span>
                    <span className="font-medium">{apt.customer.name}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{apt.service.name}</span>
                </div>
              ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
