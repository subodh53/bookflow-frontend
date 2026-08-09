import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CalendarClock, Search, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
import type { Appointment, AppointmentStatus, ListResponse } from '@/lib/api-types'
import { formatMoney } from '@/utils/format'
import { formatDateInZone, formatTimeInZone } from '@/utils/timezone'
import {
  APPOINTMENT_STATUS_BADGES,
  APPOINTMENT_STATUS_LABELS,
  PAYMENT_STATUS_BADGES,
} from '@/features/appointments/status'

type StatusFilter = 'ALL' | AppointmentStatus

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'All statuses' },
  ...(Object.keys(APPOINTMENT_STATUS_LABELS) as AppointmentStatus[]).map((s) => ({
    value: s as StatusFilter,
    label: APPOINTMENT_STATUS_LABELS[s],
  })),
]

export default function AppointmentsPage() {
  const { business } = useAuth()
  const timezone = business?.timezone ?? 'UTC'
  const [searchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('ALL')
  const queryClient = useQueryClient()

  const highlightId = searchParams.get('appointment')

  const list = useQuery({
    queryKey: queryKeys.appointments.list({ search, status: status === 'ALL' ? undefined : status }),
    queryFn: () =>
      api.get<ListResponse<Appointment>>('/appointments', {
        search: search || undefined,
        status: status === 'ALL' ? undefined : status,
        page_size: 100,
      }),
  })

  const invalidate = (): void => {
    void queryClient.invalidateQueries({ queryKey: ['appointments'] })
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const cancel = useMutation({
    mutationFn: (id: string) => api.post<Appointment>(`/appointments/${id}/cancel`),
    onSuccess: () => {
      toast.success('Appointment cancelled.')
      invalidate()
    },
  })
  const complete = useMutation({
    mutationFn: (id: string) => api.post<Appointment>(`/appointments/${id}/complete`),
    onSuccess: () => {
      toast.success('Marked complete.')
      invalidate()
    },
  })
  const noShow = useMutation({
    mutationFn: (id: string) => api.post<Appointment>(`/appointments/${id}/no-show`),
    onSuccess: () => {
      toast.success('Marked as no-show.')
      invalidate()
    },
  })

  const appointments = useMemo(() => list.data?.items ?? [], [list.data])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Appointments</h1>
          <p className="text-sm text-muted-foreground">
            {list.data ? `${list.data.total} total` : 'Every booking, in one place'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search name or email…"
              className="w-56 pl-9"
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
          <Select value={status} onValueChange={(v) => setStatus(v as StatusFilter)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {list.isPending ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : appointments.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <CalendarClock className="size-8 text-muted-foreground" />
            <p className="font-medium">No appointments match</p>
            <p className="text-sm text-muted-foreground">Try clearing filters or check the calendar.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {appointments.map((apt) => (
                  <TableRow key={apt.id} className={apt.id === highlightId ? 'bg-secondary/60' : undefined}>
                    <TableCell className="whitespace-nowrap">
                      <p className="text-sm font-medium">{formatDateInZone(apt.start, timezone)}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {formatTimeInZone(apt.start, timezone)}–{formatTimeInZone(apt.end, timezone)}
                      </p>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-medium">{apt.customer.name}</p>
                      <p className="text-xs text-muted-foreground">{apt.customer.email}</p>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">{apt.service.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {formatMoney(apt.amountCents, apt.currency)}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant={APPOINTMENT_STATUS_BADGES[apt.status]}>
                        {APPOINTMENT_STATUS_LABELS[apt.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={PAYMENT_STATUS_BADGES[apt.paymentStatus]}>
                        {apt.paymentStatus}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        {apt.status === 'CONFIRMED' || apt.status === 'PENDING_PAYMENT' ? (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-muted-foreground"
                              disabled={complete.isPending}
                              onClick={() => complete.mutate(apt.id)}
                            >
                              Complete
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive"
                              disabled={noShow.isPending}
                              onClick={() => noShow.mutate(apt.id)}
                            >
                              No-show
                            </Button>
                            <CancelAppointmentButton appointment={apt} onCancel={() => cancel.mutate(apt.id)} />
                          </>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function CancelAppointmentButton({
  appointment,
  onCancel,
}: {
  appointment: Appointment
  onCancel: () => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setOpen(true)}>
        Cancel
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel this appointment?</DialogTitle>
          <DialogDescription>
            {appointment.customer.name} · {appointment.service.name}. This frees the slot for someone
            else.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Keep it
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              onCancel()
              setOpen(false)
            }}
          >
            Cancel appointment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
