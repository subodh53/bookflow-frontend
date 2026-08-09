import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import {
  BarChart3,
  CalendarCheck2,
  CalendarDays,
  Clock3,
  LayoutGrid,
  LogOut,
  Menu,
  Scissors,
  Settings,
  Shield,
  Users,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { useAuth } from '@/providers/AuthProvider'
import { Logo, LogoMark } from '@/components/brand/Logo'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'

interface NavItem {
  to: string
  label: string
  icon: typeof LayoutGrid
  end?: boolean
}

const ownerNav: NavItem[] = [
  { to: '/dashboard/today', label: 'Today', icon: LayoutGrid },
  { to: '/dashboard/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/dashboard/appointments', label: 'Appointments', icon: CalendarCheck2 },
  { to: '/dashboard/customers', label: 'Customers', icon: Users },
  { to: '/dashboard/services', label: 'Services', icon: Scissors },
  { to: '/dashboard/availability', label: 'Availability', icon: Clock3 },
  { to: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/dashboard/settings', label: 'Settings', icon: Settings },
]

const adminNav: NavItem[] = [
  { to: '/admin/businesses', label: 'Businesses', icon: Shield },
]

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}

function NavItems({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              isActive
                ? 'bg-secondary text-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )
          }
        >
          <item.icon className="size-4 shrink-0" />
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}

function Sidebar({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <NavLink to={items[0]?.to ?? '/dashboard/today'} onClick={onNavigate}>
        <Logo />
      </NavLink>
      <NavItems items={items} onNavigate={onNavigate} />
      <div className="mt-auto">
        <Separator className="mb-4" />
        <p className="px-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          Appointments, made personal
        </p>
      </div>
    </div>
  )
}

export function DashboardLayout() {
  const { user, business, logout } = useAuth()
  const navigate = useNavigate()
  const [navOpen, setNavOpen] = useState(false)
  const isAdmin = user?.role === 'SUPER_ADMIN'
  const items = isAdmin ? adminNav : ownerNav
  const header = isAdmin ? 'Platform' : (business?.name ?? 'Your business')

  const handleLogout = async (): Promise<void> => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-dvh bg-background">
      {/* Desktop rail */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-border bg-card lg:block">
        <Sidebar items={items} />
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-border bg-card px-4 lg:hidden">
        <Sheet open={navOpen} onOpenChange={setNavOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open navigation">
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0">
            <SheetHeader className="flex-row items-center justify-between border-b border-border px-4 py-3">
              <SheetTitle className="text-left">
                <Logo />
              </SheetTitle>
            </SheetHeader>
            <div className="p-3">
              <Sidebar items={items} onNavigate={() => setNavOpen(false)} />
            </div>
          </SheetContent>
        </Sheet>
        <span className="font-display font-semibold tracking-tight">{header}</span>
        <span className="ml-auto">
          <LogoMark className="size-5 text-seal" />
        </span>
      </header>

      {/* Main */}
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 hidden h-14 items-center justify-between border-b border-border bg-card/80 px-6 backdrop-blur lg:flex">
          <h1 className="font-display text-sm font-semibold tracking-tight">{header}</h1>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Avatar className="size-8">
                  <AvatarFallback>{initials(user?.name ?? '?')}</AvatarFallback>
                </Avatar>
                <span className="text-left">
                  <span className="block text-sm font-medium leading-tight">{user?.name}</span>
                  <span className="block text-xs text-muted-foreground leading-tight">
                    {business?.email ?? user?.email}
                  </span>
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <span className="block font-medium text-foreground">{user?.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{user?.email}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => void handleLogout()}>
                <LogOut className="size-4" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
