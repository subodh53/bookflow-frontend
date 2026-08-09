import { Link } from 'react-router'
import { CalendarX2 } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { Button } from '@/components/ui/button'

export default function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <Logo />
      <div className="flex size-14 items-center justify-center rounded-full bg-secondary text-seal">
        <CalendarX2 className="size-7" />
      </div>
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.22em] text-seal">404 — blank page</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">Nothing booked here</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
          The page you're after doesn't exist. Let's get you back to the ledger.
        </p>
      </div>
      <div className="flex gap-3">
        <Button asChild>
          <Link to="/dashboard/today">Go to Today</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/login">Sign in</Link>
        </Button>
      </div>
    </div>
  )
}
