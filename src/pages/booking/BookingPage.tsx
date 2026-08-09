import { useMemo, useState } from 'react'
import { useParams } from 'react-router'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import {
  Banknote,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  LoaderCircle,
} from 'lucide-react'
import { PublicPageHeader } from '@/components/booking/PublicPageHeader'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/cn'
import type { Slot } from '@/lib/api-types'
import { formatMoney } from '@/utils/format'
import {
  dateKeyToZonedDate,
  toDateKey,
} from '@/utils/timezone'
import {
  bookingDetailsSchema,
  type BookingDetailsValues,
} from '@/features/booking/schema'
import {
  useBookAppointment,
  usePublicBusiness,
  usePublicSlots,
} from '@/features/booking/query'

const WINDOW_DAYS = 7

function addDaysKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number)
  const date = new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, (d ?? 1) + days))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

function dayLabel(dateKey: string, timezone: string): { day: string; date: string } {
  const date = dateKeyToZonedDate(dateKey, timezone)
  const label = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'short' }).format(date)
  const num = new Intl.DateTimeFormat('en-US', { timeZone: timezone, day: 'numeric' }).format(date)
  return { day: label, date: num }
}

export default function BookingPage() {
  const { slug = '' } = useParams()
  const business = usePublicBusiness(slug)
  const timezone = business.data?.profile.timezone ?? 'UTC'

  const [serviceId, setServiceId] = useState<string | null>(null)
  const [windowStart, setWindowStart] = useState(() => toDateKey(new Date(), 'UTC'))
  const [selected, setSelected] = useState<{ date: string; slot: Slot | null } | null>(null)

  const todayKey = useMemo(() => toDateKey(new Date(), timezone), [timezone])
  const windowEnd = addDaysKey(windowStart, WINDOW_DAYS - 1)

  const slots = usePublicSlots(slug, serviceId, windowStart, windowEnd)
  const book = useBookAppointment(slug)

  const detailsForm = useForm<BookingDetailsValues>({
    resolver: zodResolver(bookingDetailsSchema),
    mode: 'onBlur',
    defaultValues: { name: '', email: '', phone: '', notes: '' },
  })

  if (business.isPending) {
    return (
      <div className="min-h-dvh bg-background">
        <div className="mx-auto w-full max-w-2xl space-y-4 px-5 py-8">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      </div>
    )
  }

  if (business.isError || !business.data) {
    return (
      <div className="min-h-dvh bg-background">
        <div className="mx-auto w-full max-w-md px-5 py-16 text-center">
          <p className="font-display text-lg font-bold">Page not found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            This booking page doesn't exist or isn't available.
          </p>
        </div>
      </div>
    )
  }

  const { profile, settings, services } = business.data
  const bookableServices = services.filter((s) => s.isActive && s.isVisibleOnBookingPage)

  const selectedService = bookableServices.find((s) => s.id === serviceId) ?? null
  const windowDates = Array.from({ length: WINDOW_DAYS }, (_, i) => addDaysKey(windowStart, i))
  const canGoBack = windowStart > todayKey
  const chosenDay = slots.data?.days.find((d) => d.date === selected?.date) ?? null

  async function onSubmit(values: BookingDetailsValues): Promise<void> {
    if (!selectedService || !selected?.slot) {
      toast.error('Pick a time first.')
      return
    }
    await book.mutateAsync({
      slug,
      serviceId: selectedService.id,
      start: selected.slot.start,
      name: values.name,
      email: values.email,
      phone: values.phone,
      notes: values.notes || undefined,
    })
  }

  return (
    <div className="min-h-dvh bg-background pb-28 sm:pb-0">
      <PublicPageHeader name={profile.name} tagline={profile.tagline} />

      <main className="mx-auto w-full max-w-2xl px-5 py-6">
        {/* Step rail */}
        <ol className="mb-6 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          {[
            { n: 1, label: 'Service' },
            { n: 2, label: 'Time' },
            { n: 3, label: 'Details' },
          ].map((step, i) => {
            const done = i === 0 ? Boolean(selectedService) : i === 1 ? Boolean(selected) : false
            const current = i === 0 ? !selectedService : i === 1 ? !selected && Boolean(selectedService) : Boolean(selected)
            return (
              <li key={step.n} className="flex items-center gap-2">
                {i > 0 ? <span className="text-muted-foreground/40">/</span> : null}
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5',
                    done && 'text-seal',
                    current && 'text-ink',
                  )}
                >
                  <span
                    className={cn(
                      'flex size-4 items-center justify-center rounded-full border text-[9px]',
                      done
                        ? 'border-seal bg-seal text-paper'
                        : 'border-border bg-card',
                    )}
                  >
                    {done ? <Check className="size-2.5" /> : step.n}
                  </span>
                  {step.label}
                </span>
              </li>
            )
          })}
        </ol>

        {/* Services */}
        <section className="space-y-2" aria-labelledby="services-heading">
          <h2 id="services-heading" className="font-display text-sm font-semibold tracking-tight">
            Choose a service
          </h2>
          {bookableServices.map((service) => {
            const active = service.id === serviceId
            return (
              <button
                key={service.id}
                type="button"
                onClick={() => {
                  setServiceId(service.id)
                  setSelected(null)
                }}
                className={cn(
                  'block w-full rounded-xl border bg-card p-4 text-left transition-colors',
                  active ? 'border-seal ring-1 ring-seal' : 'border-border hover:border-muted-foreground/40',
                )}
                aria-pressed={active}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display font-semibold tracking-tight">{service.name}</p>
                    {service.description ? (
                      <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{service.description}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="font-display text-sm font-bold">{formatMoney(service.priceCents, service.currency)}</span>
                    <Badge variant="secondary" className="gap-1 font-mono text-[10px]">
                      <Clock3 className="size-3" />
                      {service.durationMinutes} min
                    </Badge>
                  </div>
                </div>
              </button>
            )
          })}
          {bookableServices.length === 0 ? (
            <Alert>
              <AlertDescription>No services are bookable right now.</AlertDescription>
            </Alert>
          ) : null}
        </section>

        {selectedService ? (
          <>
            <Separator className="my-6" />

            {/* Time picker */}
            <section aria-labelledby="time-heading">
              <div className="flex items-center justify-between gap-3">
                <h2 id="time-heading" className="font-display text-sm font-semibold tracking-tight">
                  Pick a time
                </h2>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    disabled={!canGoBack}
                    onClick={() => setWindowStart((s) => addDaysKey(s, -WINDOW_DAYS))}
                    aria-label="Earlier week"
                  >
                    <ChevronLeft className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    onClick={() => setWindowStart((s) => addDaysKey(s, WINDOW_DAYS))}
                    aria-label="Next week"
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>

              {/* Day pills */}
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {windowDates.map((date) => {
                  const { day, date: num } = dayLabel(date, timezone)
                  const isToday = date === todayKey
                  const isSelected = selected?.date === date
                  return (
                    <button
                      key={date}
                      type="button"
                      onClick={() =>
                        setSelected((prev) => {
                          if (prev?.date === date) return prev
                          const firstAvailable = slots.data?.days
                            .find((d) => d.date === date)
                            ?.slots.find((s) => s.available)
                          return { date, slot: firstAvailable ?? null }
                        })
                      }
                      className={cn(
                        'flex w-16 shrink-0 flex-col items-center gap-0.5 rounded-lg border py-2 transition-colors',
                        isSelected ? 'border-seal bg-seal text-paper' : 'border-border bg-card hover:border-muted-foreground/40',
                      )}
                      aria-pressed={isSelected}
                    >
                      <span className="text-[10px] font-mono uppercase tracking-wide opacity-70">
                        {isToday ? 'Today' : day}
                      </span>
                      <span className="font-display text-base font-bold">{num}</span>
                    </button>
                  )
                })}
              </div>

              {/* Slots */}
              <div className="mt-4 space-y-3">
                {slots.isPending ? (
                  <div className="grid grid-cols-3 gap-2">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <Skeleton key={i} className="h-9 rounded-md" />
                    ))}
                  </div>
                ) : slots.isError ? (
                  <Alert variant="destructive">
                    <AlertDescription>Couldn't load available times.</AlertDescription>
                  </Alert>
                ) : !chosenDay || chosenDay.slots.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                    No availability on this day. Try another day or week.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {chosenDay.slots.map((slot) => {
                      const isSelected = selected?.slot?.start === slot.start
                      return (
                        <button
                          key={slot.start}
                          type="button"
                          disabled={!slot.available}
                          onClick={() => setSelected({ date: chosenDay.date, slot })}
                          className={cn(
                            'rounded-md border px-2 py-2 text-sm font-medium transition-colors',
                            !slot.available &&
                              'cursor-not-allowed border-border text-muted-foreground/50 line-through',
                            slot.available && !isSelected &&
                              'border-border bg-card hover:border-seal hover:text-seal',
                            isSelected && 'border-seal bg-seal text-paper',
                          )}
                          aria-pressed={isSelected}
                        >
                          {new Intl.DateTimeFormat('en-US', { timeZone: timezone, hour: 'numeric', minute: '2-digit' }).format(new Date(slot.start))}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            </section>

            <Separator className="my-6" />

            {/* Details */}
            <section aria-labelledby="details-heading">
              <h2 id="details-heading" className="font-display text-sm font-semibold tracking-tight">
                Your details
              </h2>
              <Form {...detailsForm}>
                <form id="booking-form" onSubmit={detailsForm.handleSubmit(onSubmit)} className="mt-3 space-y-4" noValidate>
                  <FormField
                    control={detailsForm.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Full name</FormLabel>
                        <FormControl>
                          <Input placeholder="Ada Nwosu" autoComplete="name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                      control={detailsForm.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input type="email" placeholder="you@example.com" autoComplete="email" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={detailsForm.control}
                      name="phone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone</FormLabel>
                          <FormControl>
                            <Input type="tel" placeholder="(555) 010-2030" autoComplete="tel" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={detailsForm.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes (optional)</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Anything we should know?" rows={3} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </form>
              </Form>
            </section>
          </>
        ) : null}
      </main>

      {/* Sticky confirm bar (mobile) */}
      {selectedService ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-5 py-3 backdrop-blur sm:hidden">
          <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3">
            <div>
              <p className="text-xs text-muted-foreground">Appointment</p>
              <p className="font-display text-sm font-bold">
                {selectedService.name}
                {selected?.slot ? ` · ${new Intl.DateTimeFormat('en-US', { timeZone: timezone, month: 'short', day: 'numeric' }).format(new Date(selected.slot.start))}` : ''}
              </p>
            </div>
            <Button
              type="submit"
              form="booking-form"
              disabled={!selected?.slot || detailsForm.formState.isSubmitting || book.isPending}
              onClick={() => detailsForm.handleSubmit(onSubmit)()}
            >
              {book.isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
              {formatMoney(selectedService.priceCents, selectedService.currency)}
            </Button>
          </div>
        </div>
      ) : null}

      {/* Desktop confirm */}
      {selectedService ? (
        <div className="mx-auto hidden w-full max-w-2xl px-5 pb-10 sm:block">
          <Separator className="mb-5" />
          <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-secondary">
                <Banknote className="size-5 text-seal" />
              </div>
              <div>
                <p className="text-sm font-medium">
                  {selectedService.name}
                  {settings.requirePaymentForBooking ? ' — payment due at checkout' : ''}
                </p>
                <p className="text-xs text-muted-foreground">
                  {selected?.slot
                    ? `${new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(selected.slot.start))} at ${new Intl.DateTimeFormat('en-US', { timeZone: timezone, hour: 'numeric', minute: '2-digit' }).format(new Date(selected.slot.start))}`
                    : 'Pick a time to continue'}
                </p>
              </div>
            </div>
            <Button
              size="lg"
              form="booking-form"
              disabled={!selected?.slot || detailsForm.formState.isSubmitting || book.isPending}
              onClick={() => detailsForm.handleSubmit(onSubmit)()}
            >
              {book.isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
              {book.isPending ? 'Booking…' : `Book · ${formatMoney(selectedService.priceCents, selectedService.currency)}`}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mx-auto w-full max-w-2xl px-5 pb-8 pt-4 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        Powered by BookFlow
      </div>
    </div>
  )
}
