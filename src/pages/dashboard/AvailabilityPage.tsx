import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CalendarOff, Clock3, Plus, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  RadioGroup,
  RadioGroupItem,
} from '@/components/ui/radio-group'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { useAuth } from '@/providers/AuthProvider'
import type {
  AvailabilityOverride,
  AvailabilityOverrideInput,
  OverrideType,
  WeeklyAvailability,
  WeeklyAvailabilityInput,
} from '@/lib/api-types'
import { toDateKey } from '@/utils/timezone'

const DAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function formatBlock(block: WeeklyAvailability): string {
  const fmt = (t: string): string => {
    const [h, m] = t.split(':').map(Number)
    const date = new Date(0, 0, 0, h ?? 0, m ?? 0)
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  }
  return `${fmt(block.startTime)} – ${fmt(block.endTime)}`
}

export default function AvailabilityPage() {
  const { business } = useAuth()
  const timezone = business?.timezone ?? 'UTC'
  const queryClient = useQueryClient()
  const [addDay, setAddDay] = useState<number | null>(null)
  const [addOverrideOpen, setAddOverrideOpen] = useState(false)

  const weekly = useQuery({
    queryKey: queryKeys.availability.weekly(),
    queryFn: () => api.get<WeeklyAvailability[]>('/availability/weekly'),
  })

  const overrides = useQuery({
    queryKey: queryKeys.availability.overrides(),
    queryFn: () => api.get<AvailabilityOverride[]>('/availability/overrides'),
  })

  const invalidate = (): void => {
    void queryClient.invalidateQueries({ queryKey: ['availability'] })
  }

  const toggle = useMutation({
    mutationFn: (block: WeeklyAvailability) =>
      api.patch<WeeklyAvailability>(`/availability/weekly/${block.id}`, {
        isActive: !block.isActive,
      }),
    onSuccess: () => invalidate(),
    onError: (error) => toast.error(error.message),
  })

  const removeBlock = useMutation({
    mutationFn: (id: string) => api.del<{ ok: boolean }>(`/availability/weekly/${id}`),
    onSuccess: () => invalidate(),
    onError: (error) => toast.error(error.message),
  })

  const removeOverride = useMutation({
    mutationFn: (id: string) => api.del<{ ok: boolean }>(`/availability/overrides/${id}`),
    onSuccess: () => invalidate(),
    onError: (error) => toast.error(error.message),
  })

  const today = toDateKey(new Date(), timezone)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Availability</h1>
          <p className="text-sm text-muted-foreground">
            Your weekly hours set the default slots. Shown in {timezone}.
          </p>
        </div>
        <Button onClick={() => setAddOverrideOpen(true)}>
          <CalendarOff className="size-4" /> Add exception
        </Button>
      </div>

      {/* Weekly schedule */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock3 className="size-4 text-seal" /> Weekly hours
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4">
          {weekly.isPending ? (
            <Skeleton className="h-48 rounded-xl" />
          ) : (
            DAY_LABELS.map((label, dow) => {
              const blocks = (weekly.data ?? []).filter((b) => b.dayOfWeek === dow)
              return (
                <div key={dow} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
                  <div className="w-24 shrink-0">
                    <p className="text-sm font-medium">{label}</p>
                  </div>
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    {blocks.length === 0 ? (
                      <span className="text-sm text-muted-foreground">No hours set</span>
                    ) : (
                      blocks.map((block) => (
                        <span key={block.id} className="inline-flex items-center gap-1.5">
                          <Badge variant={block.isActive ? 'success' : 'muted'} className="font-mono">
                            {formatBlock(block)}
                          </Badge>
                          <Switch
                            checked={block.isActive}
                            onCheckedChange={() => toggle.mutate(block)}
                            aria-label={`Toggle ${label} ${formatBlock(block)}`}
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-6 text-muted-foreground hover:text-destructive"
                            onClick={() => removeBlock.mutate(block.id)}
                            aria-label={`Remove ${label} ${formatBlock(block)}`}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </span>
                      ))
                    )}
                    <Button variant="ghost" size="sm" className="text-seal" onClick={() => setAddDay(dow)}>
                      <Plus className="size-4" /> Add hours
                    </Button>
                  </div>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>

      {/* Overrides */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarOff className="size-4 text-seal" /> Exceptions
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          {overrides.isPending ? (
            <Skeleton className="h-24 rounded-xl" />
          ) : overrides.data && overrides.data.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No exceptions. Add a day off or special hours any time.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {overrides.data?.map((override) => (
                <div key={override.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs">{override.date}</span>
                      <Badge variant={override.type === 'SPECIAL_HOURS' ? 'warning' : 'muted'}>
                        {override.type}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {override.type === 'SPECIAL_HOURS' && override.startTime && override.endTime
                        ? `${override.startTime} – ${override.endTime}`
                        : override.reason || (override.type === 'HOLIDAY' ? 'Holiday' : 'Closed')}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-destructive"
                    onClick={() => removeOverride.mutate(override.id)}
                    aria-label="Remove exception"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <AddBlockDialog
        open={addDay !== null}
        onOpenChange={(open) => !open && setAddDay(null)}
        dayOfWeek={addDay}
        onAdd={(body) => {
          api
            .post<WeeklyAvailability>('/availability/weekly', body)
            .then(() => {
              toast.success('Hours added.')
              setAddDay(null)
              invalidate()
            })
            .catch((error) => toast.error(error.message))
        }}
      />

      <AddOverrideDialog
        open={addOverrideOpen}
        onOpenChange={setAddOverrideOpen}
        minDate={today}
        onAdd={(body) => {
          api
            .post<AvailabilityOverride>('/availability/overrides', body)
            .then(() => {
              toast.success('Exception added.')
              setAddOverrideOpen(false)
              invalidate()
            })
            .catch((error) => toast.error(error.message))
        }}
      />
    </div>
  )
}

function AddBlockDialog({
  open,
  onOpenChange,
  dayOfWeek,
  onAdd,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  dayOfWeek: number | null
  onAdd: (body: WeeklyAvailabilityInput) => void
}) {
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('17:00')

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next) {
          setStart('09:00')
          setEnd('17:00')
        }
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Add hours for {dayOfWeek !== null ? DAY_LABELS[dayOfWeek] : ''}</DialogTitle>
          <DialogDescription>Clients can book in this window every week.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="block-start">Start</Label>
            <Input id="block-start" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="block-end">End</Label>
            <Input id="block-end" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={dayOfWeek === null}
            onClick={() => dayOfWeek !== null && onAdd({ dayOfWeek, startTime: start, endTime: end, isActive: true })}
          >
            Add hours
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function AddOverrideDialog({
  open,
  onOpenChange,
  minDate,
  onAdd,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  minDate: string
  onAdd: (body: AvailabilityOverrideInput) => void
}) {
  const [type, setType] = useState<OverrideType>('CLOSED')
  const [date, setDate] = useState(minDate)
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('17:00')
  const [reason, setReason] = useState('')

  const submit = (): void => {
    onAdd({
      date,
      type,
      startTime: type === 'SPECIAL_HOURS' ? start : null,
      endTime: type === 'SPECIAL_HOURS' ? end : null,
      reason,
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next) {
          setType('CLOSED')
          setDate(minDate)
          setStart('09:00')
          setEnd('17:00')
          setReason('')
        }
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Add an exception</DialogTitle>
          <DialogDescription>A day off or adjusted hours for a single date.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="override-date">Date</Label>
            <Input id="override-date" type="date" min={minDate} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <RadioGroup value={type} onValueChange={(v) => setType(v as OverrideType)} className="flex flex-col gap-2">
            {[
              { value: 'CLOSED', label: 'Closed all day' },
              { value: 'HOLIDAY', label: 'Holiday' },
              { value: 'LEAVE', label: 'Personal day' },
              { value: 'SPECIAL_HOURS', label: 'Special hours' },
            ].map((opt) => (
              <div key={opt.value} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2">
                <RadioGroupItem value={opt.value} id={`ovr-${opt.value}`} />
                <Label htmlFor={`ovr-${opt.value}`} className="flex-1 cursor-pointer font-normal">
                  {opt.label}
                </Label>
              </div>
            ))}
          </RadioGroup>
          {type === 'SPECIAL_HOURS' ? (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="ovr-start">Start</Label>
                <Input id="ovr-start" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ovr-end">End</Label>
                <Input id="ovr-end" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
              </div>
            </div>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="ovr-reason">Note (optional)</Label>
            <Input
              id="ovr-reason"
              placeholder="e.g. Public holiday"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit}>Add exception</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
