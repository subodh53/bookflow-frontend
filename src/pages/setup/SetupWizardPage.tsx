import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { api } from '@/lib/api'
import { useAuth } from '@/providers/AuthProvider'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/utils/format'
import type { BusinessProfile, Service, WeeklyAvailability } from '@/lib/api-types'
import { Logo } from '@/components/brand/Logo'
import { DAY_LABELS_SHORT } from '@/features/availability/labels'

interface DraftService {
  name: string
  durationMinutes: number
  priceCents: number
}

const DEFAULT_DRAFT: DraftService = { name: '', durationMinutes: 30, priceCents: 5000 }

const STEPS = [
  { n: 1, label: 'Service' },
  { n: 2, label: 'Hours' },
  { n: 3, label: 'Publish' },
]

export default function SetupWizardPage() {
  const navigate = useNavigate()
  const { user, business, setSession } = useAuth()

  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<DraftService>(DEFAULT_DRAFT)
  const [blocks, setBlocks] = useState<{ dayOfWeek: number; startTime: string; endTime: string }[]>([
    { dayOfWeek: 1, startTime: '09:00', endTime: '17:00' },
    { dayOfWeek: 2, startTime: '09:00', endTime: '17:00' },
    { dayOfWeek: 3, startTime: '09:00', endTime: '17:00' },
    { dayOfWeek: 4, startTime: '09:00', endTime: '17:00' },
    { dayOfWeek: 5, startTime: '09:00', endTime: '17:00' },
  ])
  const [savingHours, setSavingHours] = useState(false)

  const publish = useMutation({
    mutationFn: async () => {
      await api.post<Service>('/services', {
        name: draft.name,
        description: '',
        durationMinutes: draft.durationMinutes,
        priceCents: draft.priceCents,
        currency: 'USD',
        bufferMinutes: 0,
        paymentPolicy: 'NONE',
        partialPaymentPercentage: 0,
        isActive: true,
        isVisibleOnBookingPage: true,
        sortOrder: 1,
      })
      return api.post<BusinessProfile>('/business/publish')
    },
    onSuccess: (profile) => {
      toast.success('Your page is live.')
      if (user) setSession({ user, business: profile })
      navigate('/dashboard', { replace: true })
    },
    onError: (error) => toast.error(error.message),
  })

  const saveBlocks = async (): Promise<void> => {
    const existing = await api.get<WeeklyAvailability[]>('/availability/weekly')
    const existingDays = new Set(existing.map((b) => b.dayOfWeek))
    for (const entry of existing) {
      if (!blocks.some((b) => b.dayOfWeek === entry.dayOfWeek)) {
        await api.del(`/availability/weekly/${entry.id}`)
      }
    }
    for (const block of blocks) {
      if (existingDays.has(block.dayOfWeek)) continue
      await api.post<WeeklyAvailability>('/availability/weekly', {
        dayOfWeek: block.dayOfWeek,
        startTime: block.startTime,
        endTime: block.endTime,
        isActive: true,
      })
    }
  }

  const serviceValid = draft.name.trim().length >= 2 && draft.durationMinutes >= 5
  const hoursValid = blocks.length > 0

  const goNext = async (): Promise<void> => {
    if (step === 0 && serviceValid) {
      setStep(1)
      return
    }
    if (step === 1 && hoursValid) {
      setSavingHours(true)
      try {
        // Persist hours now so failures surface before the final step.
        await saveBlocks()
        setStep(2)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Could not save your hours.')
      } finally {
        setSavingHours(false)
      }
    }
  }

  const toggleDay = (dayOfWeek: number): void => {
    setBlocks((prev) =>
      prev.some((b) => b.dayOfWeek === dayOfWeek)
        ? prev.filter((b) => b.dayOfWeek !== dayOfWeek)
        : [...prev, { dayOfWeek, startTime: '09:00', endTime: '17:00' }],
    )
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      {/* Ink header */}
      <header className="relative overflow-hidden bg-ink text-paper">
        <div className="ticket-perf absolute inset-0 opacity-[0.06]" aria-hidden />
        <div className="relative mx-auto w-full max-w-2xl px-5 py-8">
          <Logo dark />
          <h1 className="mt-6 font-display text-3xl font-bold tracking-tight">
            {business?.name ?? 'Your business'}
          </h1>
          <p className="mt-1 max-w-md text-sm text-paper/70">
            Two quick steps and your booking page goes live. You can refine everything later.
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-6">
        {/* Step rail */}
        <ol className="mb-6 flex items-center justify-between">
          {STEPS.map((s, i) => {
            const done = i < step
            const current = i === step
            return (
              <li key={s.n} className="flex flex-1 items-center gap-2 last:flex-none">
                <span
                  className={cn(
                    'flex size-7 items-center justify-center rounded-full border font-mono text-xs',
                    done && 'border-seal bg-seal text-paper',
                    current && 'border-seal text-seal',
                    !done && !current && 'border-border text-muted-foreground',
                  )}
                >
                  {done ? <Check className="size-4" /> : s.n}
                </span>
                <span
                  className={cn(
                    'font-mono text-[11px] uppercase tracking-[0.14em]',
                    current ? 'text-ink' : 'text-muted-foreground',
                  )}
                >
                  {s.label}
                </span>
                {i < STEPS.length - 1 ? (
                  <span className="mx-2 h-px flex-1 bg-border" aria-hidden />
                ) : null}
              </li>
            )
          })}
        </ol>

        {step === 0 ? (
          <Card>
            <CardContent className="space-y-4 p-6">
              <div>
                <h2 className="font-display text-lg font-bold tracking-tight">Your first service</h2>
                <p className="text-sm text-muted-foreground">This will appear on your booking page.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="svc-name">Service name</Label>
                <Input
                  id="svc-name"
                  placeholder="Classic haircut"
                  value={draft.name}
                  onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                  autoFocus
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="svc-duration">Duration (min)</Label>
                  <Input
                    id="svc-duration"
                    type="number"
                    min={5}
                    value={draft.durationMinutes}
                    onChange={(e) => setDraft((d) => ({ ...d, durationMinutes: Number(e.target.value) }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="svc-price">Price</Label>
                  <Input
                    id="svc-price"
                    type="number"
                    min={0}
                    step={0.01}
                    value={draft.priceCents / 100}
                    onChange={(e) => setDraft((d) => ({ ...d, priceCents: Math.round(Number(e.target.value) * 100) }))}
                  />
                </div>
              </div>
              <div className="rounded-lg bg-secondary/50 px-3 py-2 text-sm text-muted-foreground">
                {draft.name.trim()
                  ? `Clients will see “${draft.name.trim()}” at ${formatMoney(draft.priceCents)} for ${draft.durationMinutes} min.`
                  : 'Name it so clients know what they\'re booking.'}
              </div>
            </CardContent>
          </Card>
        ) : step === 1 ? (
          <Card>
            <CardContent className="space-y-4 p-6">
              <div>
                <h2 className="font-display text-lg font-bold tracking-tight">When are you open?</h2>
                <p className="text-sm text-muted-foreground">Pick the days clients can book. Hours default to 9am–5pm.</p>
              </div>
              <div className="space-y-2">
                {DAY_LABELS_SHORT.map((label, dow) => {
                  const on = blocks.some((b) => b.dayOfWeek === dow)
                  return (
                    <div key={dow} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
                      <Label className="font-normal">{label}</Label>
                      <Switch checked={on} onCheckedChange={() => toggleDay(dow)} aria-label={`Toggle ${label}`} />
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="space-y-4 p-6">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-full bg-seal/10 text-seal">
                  <CheckCircle2 className="size-6" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold tracking-tight">Ready to go live</h2>
                  <p className="text-sm text-muted-foreground">Here's what your page will start with.</p>
                </div>
              </div>
              <div className="space-y-2 rounded-lg border border-border p-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Service</span>
                  <span className="font-medium">{draft.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Price</span>
                  <span className="font-medium">{formatMoney(draft.priceCents)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Open days</span>
                  <span className="font-medium">
                    {blocks.length} {blocks.length === 1 ? 'day' : 'days'}
                  </span>
                </div>
              </div>
              <p className="font-mono text-[11px] text-muted-foreground">
                Your page will live at /booking/{business?.slug ?? 'your-business'}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Nav */}
        <div className="mt-6 flex items-center justify-between">
          <Button variant="ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
            <ArrowLeft className="size-4" /> Back
          </Button>
          {step < 2 ? (
            <Button
              onClick={() => void goNext()}
              disabled={(step === 0 && !serviceValid) || (step === 1 && (!hoursValid || savingHours))}
            >
              {savingHours ? <LoaderCircle className="size-4 animate-spin" /> : null}
              Continue <ArrowRight className="size-4" />
            </Button>
          ) : (
            <Button onClick={() => publish.mutate()} disabled={publish.isPending}>
              {publish.isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
              {publish.isPending ? 'Publishing…' : 'Publish my page'}
            </Button>
          )}
        </div>
      </main>
    </div>
  )
}
