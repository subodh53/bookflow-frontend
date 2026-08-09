import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Clock3, Pencil, Plus, Scissors, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { formatMoney } from '@/utils/format'
import type { Service, ServiceInput } from '@/lib/api-types'

const DEFAULT_SERVICE: ServiceInput = {
  name: '',
  description: '',
  durationMinutes: 30,
  priceCents: 5000,
  currency: 'USD',
  bufferMinutes: 0,
  paymentPolicy: 'NONE',
  partialPaymentPercentage: 0,
  isActive: true,
  isVisibleOnBookingPage: true,
  sortOrder: 0,
}

export default function ServicesPage() {
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Service | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Service | null>(null)

  const list = useQuery({
    queryKey: queryKeys.services.all(),
    queryFn: () => api.get<Service[]>('/services'),
  })

  const invalidate = (): void => {
    void queryClient.invalidateQueries({ queryKey: ['services'] })
  }

  const save = useMutation({
    mutationFn: async (input: { id?: string; body: ServiceInput }) =>
      input.id ? api.patch<Service>(`/services/${input.id}`, input.body) : api.post<Service>('/services', input.body),
    onSuccess: () => {
      toast.success(editing ? 'Service updated.' : 'Service added.')
      setDialogOpen(false)
      invalidate()
    },
    onError: (error) => toast.error(error.message),
  })

  const remove = useMutation({
    mutationFn: (id: string) => api.del<{ ok: boolean }>(`/services/${id}`),
    onSuccess: () => {
      toast.success('Service removed.')
      setConfirmDelete(null)
      invalidate()
    },
    onError: (error) => toast.error(error.message),
  })

  const openCreate = (): void => {
    setEditing(null)
    setDialogOpen(true)
  }

  const openEdit = (service: Service): void => {
    setEditing(service)
    setDialogOpen(true)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Services</h1>
          <p className="text-sm text-muted-foreground">What your clients book, priced and timed.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="size-4" /> Add service
        </Button>
      </div>

      {list.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.data?.map((service) => (
            <Card key={service.id} className={service.isActive ? undefined : 'opacity-60'}>
              <CardContent className="flex h-full flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-secondary text-seal">
                      <Scissors className="size-4" />
                    </div>
                    <div>
                      <p className="font-display font-semibold leading-tight tracking-tight">{service.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{service.durationMinutes} min</p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="size-8" onClick={() => openEdit(service)} aria-label="Edit service">
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-destructive"
                      onClick={() => setConfirmDelete(service)}
                      aria-label="Delete service"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>

                {service.description ? (
                  <p className="line-clamp-2 text-sm text-muted-foreground">{service.description}</p>
                ) : null}

                <div className="mt-auto flex items-center justify-between gap-2">
                  <p className="font-display text-lg font-bold">{formatMoney(service.priceCents, service.currency)}</p>
                  <div className="flex flex-wrap gap-1">
                    {!service.isVisibleOnBookingPage ? <Badge variant="muted">Hidden</Badge> : null}
                    {service.paymentPolicy !== 'NONE' ? (
                      <Badge variant="warning">
                        {service.paymentPolicy === 'PARTIAL' ? `${service.partialPaymentPercentage}% deposit` : 'Full upfront'}
                      </Badge>
                    ) : null}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          {list.data && list.data.length === 0 ? (
            <Card className="sm:col-span-2 lg:col-span-3">
              <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
                <Clock3 className="size-8 text-muted-foreground" />
                <p className="font-medium">No services yet</p>
                <p className="text-sm text-muted-foreground">Add your first service so clients can book it.</p>
              </CardContent>
            </Card>
          ) : null}
        </div>
      )}

      <ServiceFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editing={editing}
        onSave={(body) => save.mutate({ id: editing?.id, body })}
        saving={save.isPending}
      />

      <Dialog open={Boolean(confirmDelete)} onOpenChange={(open) => !open && setConfirmDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove “{confirmDelete?.name}”?</DialogTitle>
            <DialogDescription>
              Existing appointments keep their history, but clients can no longer book this service.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Keep it
            </Button>
            <Button variant="destructive" onClick={() => confirmDelete && remove.mutate(confirmDelete.id)}>
              Remove service
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function ServiceFormDialog({
  open,
  onOpenChange,
  editing,
  onSave,
  saving,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: Service | null
  onSave: (body: ServiceInput) => void
  saving: boolean
}) {
  const form = useForm<ServiceInput>({
    defaultValues: editing ? toInput(editing) : DEFAULT_SERVICE,
    values: editing ? toInput(editing) : DEFAULT_SERVICE,
  })

  const policy = form.watch('paymentPolicy')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit service' : 'Add a service'}</DialogTitle>
          <DialogDescription>
            {editing ? 'Update how this service appears and is priced.' : 'Show clients what you offer and what it costs.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSave)} className="space-y-4" noValidate>
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Classic haircut" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea placeholder="What does this include?" rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="durationMinutes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Duration (min)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={5}
                        max={480}
                        {...field}
                        value={field.value}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="priceCents"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Price (USD)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        step={0.01}
                        value={field.value / 100}
                        onChange={(e) => field.onChange(Math.round(Number(e.target.value) * 100))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="bufferMinutes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Buffer (min)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        max={120}
                        {...field}
                        value={field.value}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                      />
                    </FormControl>
                    <FormDescription>Space left after the booking.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="paymentPolicy"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payment</FormLabel>
                    <FormControl>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NONE">Pay at visit</SelectItem>
                          <SelectItem value="PARTIAL">Partial deposit</SelectItem>
                          <SelectItem value="FULL">Full upfront</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            {policy === 'PARTIAL' ? (
              <FormField
                control={form.control}
                name="partialPaymentPercentage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Deposit percentage</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={1}
                        max={100}
                        {...field}
                        value={field.value}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}
            <div className="flex items-center justify-between gap-4">
              <FormField
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2 space-y-0">
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="font-normal">Accepting bookings</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="isVisibleOnBookingPage"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2 space-y-0">
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="font-normal">Show on booking page</FormLabel>
                  </FormItem>
                )}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Add service'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

function toInput(service: Service): ServiceInput {
  return {
    name: service.name,
    description: service.description,
    durationMinutes: service.durationMinutes,
    priceCents: service.priceCents,
    currency: service.currency,
    bufferMinutes: service.bufferMinutes,
    paymentPolicy: service.paymentPolicy,
    partialPaymentPercentage: service.partialPaymentPercentage,
    isActive: service.isActive,
    isVisibleOnBookingPage: service.isVisibleOnBookingPage,
    sortOrder: service.sortOrder,
  }
}
