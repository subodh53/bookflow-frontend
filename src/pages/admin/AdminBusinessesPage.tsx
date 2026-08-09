import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Search, Shield } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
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
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { SUBSCRIPTION_PLAN_LABELS, formatMoney } from '@/utils/format'
import type { AdminBusinessRow, AdminMetrics, ListResponse, SubscriptionPlan } from '@/lib/api-types'
import { SUBSCRIPTION_PLANS } from '@/lib/api-types'

type TenantStatus = 'ACTIVE' | 'DISABLED' | 'SUSPENDED'

const STATUS_BADGE: Record<TenantStatus, 'success' | 'destructive' | 'warning'> = {
  ACTIVE: 'success',
  DISABLED: 'destructive',
  SUSPENDED: 'warning',
}

export default function AdminBusinessesPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')

  const businesses = useQuery({
    queryKey: queryKeys.admin.businesses(search),
    queryFn: () =>
      api.get<ListResponse<AdminBusinessRow>>('/admin/businesses', { search: search || undefined }),
  })

  const metrics = useQuery({
    queryKey: queryKeys.admin.metrics(),
    queryFn: () => api.get<AdminMetrics>('/admin/metrics'),
  })

  const update = useMutation({
    mutationFn: (args: { id: string; status?: TenantStatus; plan?: SubscriptionPlan }) =>
      api.patch<{ plan: SubscriptionPlan; status: TenantStatus }>(`/admin/businesses/${args.id}`, {
        status: args.status,
        plan: args.plan,
      }),
    onSuccess: () => {
      toast.success('Business updated.')
      void queryClient.invalidateQueries({ queryKey: ['admin'] })
    },
    onError: (error) => toast.error(error.message),
  })

  const rows = businesses.data?.items ?? []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Businesses</h1>
          <p className="text-sm text-muted-foreground">Everything running on BookFlow.</p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search businesses…"
            className="w-64 pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Metrics */}
      {metrics.isPending ? (
        <Skeleton className="h-24 rounded-xl" />
      ) : metrics.data ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            ['Businesses', String(metrics.data.totalBusinesses)],
            ['Active', String(metrics.data.activeBusinesses)],
            ['Bookings this month', String(metrics.data.bookingsThisMonth)],
            ['Platform revenue', formatMoney(metrics.data.totalRevenueCents)],
          ].map(([label, value]) => (
            <Card key={label}>
              <CardContent className="p-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
                <p className="mt-1 font-display text-xl font-bold tracking-tight">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Business</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Page</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Appointments</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {businesses.isPending
                ? Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={6}>
                        <Skeleton className="h-8 rounded-md" />
                      </TableCell>
                    </TableRow>
                  ))
                : rows.map((biz) => (
                    <TableRow key={biz.id}>
                      <TableCell>
                        <p className="font-medium">{biz.name}</p>
                        <p className="text-xs text-muted-foreground">{biz.email}</p>
                      </TableCell>
                      <TableCell>{biz.ownerName}</TableCell>
                      <TableCell>
                        <span className="font-mono text-xs text-muted-foreground">
                          /booking/{biz.slug}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={biz.plan}
                          onValueChange={(plan) => update.mutate({ id: biz.id, plan: plan as SubscriptionPlan })}
                        >
                          <SelectTrigger className="h-8 w-32">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {SUBSCRIPTION_PLANS.map((plan) => (
                              <SelectItem key={plan} value={plan}>
                                {SUBSCRIPTION_PLAN_LABELS[plan]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Badge variant={STATUS_BADGE[biz.status]}>{biz.status}</Badge>
                          {!biz.setupComplete ? <Badge variant="muted">Incomplete setup</Badge> : null}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-sm">{biz.appointmentCount}</TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Quick status controls */}
      {rows.length > 0 ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Shield className="size-4 text-seal" />
              Change a business's subscription status from its row via the dropdowns, or use these bulk
              actions:
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => rows.forEach((b) => update.mutate({ id: b.id, status: 'ACTIVE' }))}
              >
                Activate all
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => rows.forEach((b) => update.mutate({ id: b.id, status: 'DISABLED' }))}
              >
                Disable all
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
