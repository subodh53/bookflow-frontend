import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Copy, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { useAuth } from '@/providers/AuthProvider'
import { TIMEZONES } from '@/utils/timezones'
import { getApiBase } from '@/lib/api'
import type {
  BookingSettings,
  BusinessProfile,
  NotificationChannel,
  NotificationEvent,
  NotificationPreferences,
  NotificationPreferencesInput,
} from '@/lib/api-types'
import { NOTIFICATION_EVENTS, NOTIFICATION_CHANNELS } from '@/lib/api-types'
import { z } from 'zod'
import type { ReactNode } from 'react'

const profileSchema = z.object({
  name: z.string().min(2, 'Business name is required.'),
  ownerName: z.string().min(2, 'Your name is required.'),
  email: z.string().email('Enter a valid email.'),
  phone: z.string().optional(),
  address: z.string().optional(),
  timezone: z.string().min(1, 'Pick a timezone.'),
  tagline: z.string().max(80, 'Keep the tagline short.').optional(),
  description: z.string().max(300, 'Keep the description under 300 characters.').optional(),
})

type ProfileValues = z.infer<typeof profileSchema>

const settingsSchema = z.object({
  slotIntervalMinutes: z.coerce.number().min(5).max(240),
  minNoticeMinutes: z.coerce.number().min(0),
  maxAdvanceDays: z.coerce.number().min(1).max(365),
  defaultBufferMinutes: z.coerce.number().min(0).max(120),
  requirePaymentForBooking: z.boolean(),
})

type SettingsValues = z.infer<typeof settingsSchema>

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-base tracking-tight">{title}</CardTitle>
        <p className="text-sm text-muted-foreground">{description}</p>
      </CardHeader>
      <Separator />
      <CardContent className="p-5">{children}</CardContent>
    </Card>
  )
}

export default function SettingsPage() {
  const queryClient = useQueryClient()
  const { user, setSession } = useAuth()

  const profile = useQuery({
    queryKey: queryKeys.business.profile(),
    queryFn: () => api.get<BusinessProfile>('/business/profile'),
  })

  const settings = useQuery({
    queryKey: queryKeys.business.settings(),
    queryFn: () => api.get<BookingSettings>('/business/settings'),
  })

  const notifications = useQuery({
    queryKey: queryKeys.business.notifications(),
    queryFn: () => api.get<NotificationPreferences>('/business/notifications'),
  })

  const [copied, setCopied] = useState(false)

  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    values: {
      name: profile.data?.name ?? '',
      ownerName: profile.data?.ownerName ?? '',
      email: profile.data?.email ?? '',
      phone: profile.data?.phone ?? '',
      address: profile.data?.address ?? '',
      timezone: profile.data?.timezone ?? 'America/New_York',
      tagline: profile.data?.tagline ?? '',
      description: profile.data?.description ?? '',
    },
  })

  const settingsForm = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    values: {
      slotIntervalMinutes: settings.data?.slotIntervalMinutes ?? 30,
      minNoticeMinutes: settings.data?.minNoticeMinutes ?? 60,
      maxAdvanceDays: settings.data?.maxAdvanceDays ?? 60,
      defaultBufferMinutes: settings.data?.defaultBufferMinutes ?? 0,
      requirePaymentForBooking: settings.data?.requirePaymentForBooking ?? false,
    },
  })

  const invalidate = (): void => {
    void queryClient.invalidateQueries({ queryKey: ['business'] })
  }

  const saveProfile = useMutation({
    mutationFn: (body: ProfileValues) =>
      api.patch<BusinessProfile>('/business/profile', {
        name: body.name,
        ownerName: body.ownerName,
        email: body.email,
        phone: body.phone ?? '',
        address: body.address ?? '',
        timezone: body.timezone,
        tagline: body.tagline ?? '',
        description: body.description ?? '',
      }),
    onSuccess: (updated) => {
      toast.success('Business details saved.')
      if (user) setSession({ user, business: updated })
      void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] })
      invalidate()
    },
    onError: (error) => toast.error(error.message),
  })

  const saveSettings = useMutation({
    mutationFn: (body: SettingsValues) => api.patch<BookingSettings>('/business/settings', body),
    onSuccess: () => {
      toast.success('Booking settings saved.')
      invalidate()
    },
    onError: (error) => toast.error(error.message),
  })

  const saveNotifications = useMutation({
    mutationFn: (body: NotificationPreferencesInput) =>
      api.patch<NotificationPreferences>('/business/notifications', body),
    onSuccess: () => {
      toast.success('Notification preferences saved.')
      invalidate()
    },
    onError: (error) => toast.error(error.message),
  })

  const slug = profile.data?.slug
  const bookingUrl = slug ? `${getApiBase().replace('/api/v1', '')}/booking/${slug}` : null

  const copyLink = async (): Promise<void> => {
    if (!bookingUrl) return
    try {
      await navigator.clipboard.writeText(bookingUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Could not copy the link.')
    }
  }

  const toggleChannel = (event: NotificationEvent, channel: NotificationChannel): void => {
    const current = notifications.data?.[event] ?? []
    const next = current.includes(channel)
      ? current.filter((c) => c !== channel)
      : [...current, channel]
    saveNotifications.mutate({ [event]: next })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Your business, your booking rules, your page.</p>
      </div>

      {/* Booking page link */}
      <Card className="border-seal/40 bg-seal/5">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-seal">Your booking page</p>
            <p className="mt-0.5 truncate font-medium">
              {bookingUrl ?? 'Share this link so clients can book with you.'}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            {bookingUrl ? (
              <>
                <Button variant="outline" size="sm" onClick={() => void copyLink()}>
                  <Copy className="size-4" /> {copied ? 'Copied!' : 'Copy link'}
                </Button>
                <Button asChild size="sm">
                  <a href={bookingUrl} target="_blank" rel="noreferrer">
                    <ExternalLink className="size-4" /> Open
                  </a>
                </Button>
              </>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {profile.isPending || settings.isPending || !profile.data ? (
        <Skeleton className="h-72 rounded-xl" />
      ) : (
        <>
          <Section title="Business details" description="Shown on your public booking page.">
            <Form {...profileForm}>
              <form onSubmit={profileForm.handleSubmit((v) => saveProfile.mutate(v))} className="space-y-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    control={profileForm.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Business name</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={profileForm.control}
                    name="ownerName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Your name</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    control={profileForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input type="email" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={profileForm.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={profileForm.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Address</FormLabel>
                      <FormControl>
                        <Input placeholder="Where do clients find you?" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={profileForm.control}
                  name="tagline"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tagline</FormLabel>
                      <FormControl>
                        <Input placeholder="Precision cuts, honest prices" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={profileForm.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Input placeholder="A sentence or two about your business" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={profileForm.control}
                  name="timezone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Timezone</FormLabel>
                      <FormControl>
                        <select
                          className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          {...field}
                        >
                          {TIMEZONES.map((tz) => (
                            <option key={tz} value={tz}>
                              {tz}
                            </option>
                          ))}
                        </select>
                      </FormControl>
                      <FormDescription>All times are shown in this zone.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" disabled={saveProfile.isPending}>
                  {saveProfile.isPending ? 'Saving…' : 'Save details'}
                </Button>
              </form>
            </Form>
          </Section>

          <Section title="Booking rules" description="How slots are created and when clients can book.">
            <Form {...settingsForm}>
              <form onSubmit={settingsForm.handleSubmit((v) => saveSettings.mutate(v))} className="space-y-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <FormField
                    control={settingsForm.control}
                    name="slotIntervalMinutes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Slot interval (min)</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={settingsForm.control}
                    name="minNoticeMinutes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Minimum notice (min)</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={settingsForm.control}
                    name="maxAdvanceDays"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Book up to (days)</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={settingsForm.control}
                    name="defaultBufferMinutes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Default buffer (min)</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={settingsForm.control}
                  name="requirePaymentForBooking"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
                      <div>
                        <FormLabel>Require payment to book</FormLabel>
                        <FormDescription>
                          Clients confirm with a card at checkout before the slot is held.
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <Button type="submit" disabled={saveSettings.isPending}>
                  {saveSettings.isPending ? 'Saving…' : 'Save booking rules'}
                </Button>
              </form>
            </Form>
          </Section>

          <Section
            title="Notifications"
            description="Choose how you want to hear about activity. Changes save instantly."
          >
            {notifications.isPending ? (
              <Skeleton className="h-32 rounded-xl" />
            ) : (
              <div className="space-y-1">
                {NOTIFICATION_EVENTS.map((event) => (
                  <div
                    key={event}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        {event.toLowerCase().replaceAll('_', ' ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      {NOTIFICATION_CHANNELS.map((channel) => (
                        <label key={channel} className="flex cursor-pointer items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            className="size-4 rounded border-border accent-[var(--color-seal)]"
                            checked={(notifications.data?.[event] ?? []).includes(channel)}
                            onChange={() => toggleChannel(event, channel)}
                          />
                          {channel.charAt(0) + channel.slice(1).toLowerCase()}
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Section>
        </>
      )}
    </div>
  )
}
