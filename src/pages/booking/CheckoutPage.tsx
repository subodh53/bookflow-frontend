import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { CreditCard, LoaderCircle, Lock, ShieldCheck } from 'lucide-react'
import { PublicPageHeader } from '@/components/booking/PublicPageHeader'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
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
import { api } from '@/lib/api'
import type { Appointment } from '@/lib/api-types'
import { formatMoney } from '@/utils/format'
import { formatLongDateInZone, formatTimeInZone } from '@/utils/timezone'
import {
  checkoutCardSchema,
  type CheckoutCardValues,
} from '@/features/booking/schema'
import { usePublicBusiness } from '@/features/booking/query'

export default function CheckoutPage() {
  const { slug = '', appointmentId = '' } = useParams()
  const navigate = useNavigate()

  const business = usePublicBusiness(slug)
  const timezone = business.data?.profile.timezone ?? 'UTC'

  const appointment = useQuery({
    queryKey: ['public', 'appointment', appointmentId],
    queryFn: () => api.get<Appointment>(`/public/appointments/${appointmentId}`),
    enabled: Boolean(appointmentId),
    staleTime: 60 * 1000,
  })

  const [paying, setPaying] = useState(false)

  const form = useForm<CheckoutCardValues>({
    resolver: zodResolver(checkoutCardSchema),
    mode: 'onBlur',
    defaultValues: { cardName: '', cardNumber: '', expiry: '', cvc: '' },
  })

  const payMutation = useMutation({
    mutationFn: () => api.post<{ ok: boolean }>(`/public/appointments/${appointmentId}/pay`),
    onSuccess: () => navigate(`/booking/${slug}/confirm/${appointmentId}`, { replace: true }),
  })

  async function onSubmit(_values: CheckoutCardValues): Promise<void> {
    setPaying(true)
    try {
      // Simulated Stripe latency; the mock always approves test cards.
      await new Promise((resolve) => setTimeout(resolve, 900))
      await payMutation.mutateAsync()
    } catch {
      toast.error('Payment failed. Try again.')
    } finally {
      setPaying(false)
    }
  }

  if (appointment.isPending) {
    return (
      <div className="min-h-dvh bg-background">
        <div className="mx-auto w-full max-w-lg space-y-4 px-5 py-8">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-56 rounded-xl" />
        </div>
      </div>
    )
  }

  if (appointment.isError || !appointment.data) {
    return (
      <div className="min-h-dvh bg-background">
        <div className="mx-auto w-full max-w-md px-5 py-16 text-center">
          <p className="font-display text-lg font-bold">Appointment not found</p>
          <p className="mt-1 text-sm text-muted-foreground">This checkout link isn't valid anymore.</p>
        </div>
      </div>
    )
  }

  const apt = appointment.data
  const name = business.data?.profile.name ?? 'This business'

  return (
    <div className="min-h-dvh bg-background pb-10">
      <PublicPageHeader name={name} tagline="Secure checkout" muted />

      <main className="mx-auto w-full max-w-lg px-5 py-6">
        <Card>
          <CardContent className="space-y-5 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-display font-semibold tracking-tight">{apt.service.name}</p>
                <p className="text-sm text-muted-foreground">
                  {formatLongDateInZone(apt.start, timezone)} at {formatTimeInZone(apt.start, timezone)}
                </p>
              </div>
              <p className="font-display text-lg font-bold">
                {formatMoney(apt.amountCents, apt.currency)}
              </p>
            </div>
            <Separator />
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <ShieldCheck className="size-4 text-seal" />
              Payments handled securely by BookFlow.
            </div>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <FormField
                  control={form.control}
                  name="cardName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name on card</FormLabel>
                      <FormControl>
                        <Input placeholder="Ada Nwosu" autoComplete="cc-name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="cardNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Card number</FormLabel>
                      <FormControl>
                        <Input
                          inputMode="numeric"
                          placeholder="4242 4242 4242 4242"
                          autoComplete="cc-number"
                          maxLength={19}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="expiry"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Expiry</FormLabel>
                        <FormControl>
                          <Input placeholder="MM/YY" autoComplete="cc-exp" maxLength={5} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="cvc"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>CVC</FormLabel>
                        <FormControl>
                          <Input
                            type="password"
                            placeholder="•••"
                            inputMode="numeric"
                            autoComplete="cc-csc"
                            maxLength={4}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <Button type="submit" className="w-full" size="lg" disabled={paying}>
                  {paying ? <LoaderCircle className="size-4 animate-spin" /> : <CreditCard className="size-4" />}
                  {paying ? 'Processing…' : `Pay ${formatMoney(apt.amountCents, apt.currency)}`}
                </Button>
              </form>
            </Form>

            <Alert className="bg-secondary/50">
              <AlertDescription className="flex items-center gap-2 text-xs text-muted-foreground">
                <Lock className="size-3.5" />
                Demo checkout — use any test card. The mock always approves.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
