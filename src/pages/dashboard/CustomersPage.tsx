import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search, Users2, X } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Card, CardContent } from '@/components/ui/card'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { useAuth } from '@/providers/AuthProvider'
import type { Appointment, CustomerWithStats, ListResponse } from '@/lib/api-types'
import { formatDateInZone, formatTimeInZone } from '@/utils/timezone'

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}

interface CustomerDetail {
  customer: CustomerWithStats
  history: Appointment[]
}

export default function CustomersPage() {
  const { business } = useAuth()
  const timezone = business?.timezone ?? 'UTC'
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)

  const list = useQuery({
    queryKey: queryKeys.customers.list(search),
    queryFn: () =>
      api.get<ListResponse<CustomerWithStats>>('/customers', { search: search || undefined }),
  })

  const detail = useQuery({
    queryKey: queryKeys.customers.detail(openId ?? 'none'),
    queryFn: () => api.get<CustomerDetail>(`/customers/${openId}`),
    enabled: Boolean(openId),
  })

  const customers = useMemo(() => list.data?.items ?? [], [list.data])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Customers</h1>
          <p className="text-sm text-muted-foreground">
            {list.data ? `${list.data.total} people you've served` : 'The people behind the appointments'}
          </p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search name, email, phone…"
            className="w-64 pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search ? (
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-ink"
              onClick={() => setSearch('')}
              aria-label="Clear search"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>
      </div>

      {list.isPending ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : customers.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <Users2 className="size-8 text-muted-foreground" />
            <p className="font-medium">No customers yet</p>
            <p className="text-sm text-muted-foreground">
              Customers appear here after they book or you add appointments.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Appointments</TableHead>
                  <TableHead>Last visit</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((customer) => (
                  <TableRow key={customer.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="size-9">
                          <AvatarFallback className="text-xs">{initials(customer.name)}</AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{customer.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">{customer.email}</p>
                      <p className="text-xs text-muted-foreground">{customer.phone || '—'}</p>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{customer.appointmentCount}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {customer.lastVisit ? formatDateInZone(customer.lastVisit, timezone) : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => setOpenId(customer.id)}>
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={Boolean(openId)} onOpenChange={(open) => !open && setOpenId(null)}>
        <DialogContent className="max-h-[80dvh] overflow-y-auto">
          {detail.isPending || !detail.data ? (
            <div className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-24" />
            </div>
          ) : (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <Avatar className="size-11">
                    <AvatarFallback>{initials(detail.data.customer.name)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <DialogTitle className="text-left">{detail.data.customer.name}</DialogTitle>
                    <DialogDescription>
                      {detail.data.customer.email} · {detail.data.customer.phone || 'no phone'}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>
              <div className="space-y-2">
                {detail.data.customer.notes ? (
                  <p className="rounded-lg bg-secondary/60 px-3 py-2 text-sm">{detail.data.customer.notes}</p>
                ) : null}
                <p className="pt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  Visit history
                </p>
                {detail.data.history.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No visits yet.</p>
                ) : (
                  detail.data.history
                    .toReversed()
                    .slice(0, 12)
                    .map((apt) => (
                      <div
                        key={apt.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm"
                      >
                        <div>
                          <p className="font-medium">{apt.service.name}</p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {formatDateInZone(apt.start, timezone)} · {formatTimeInZone(apt.start, timezone)}
                          </p>
                        </div>
                        <span className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                          {apt.status}
                        </span>
                      </div>
                    ))
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
