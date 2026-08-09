import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo } from '@/components/brand/Logo'
import { cn } from '@/lib/cn'

/**
 * Auth shell — ink brand panel + paper form panel.
 * Design direction: "The Appointment Ledger" (see DESIGN.md).
 */
export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow: string
  title: string
  description: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-ink text-paper lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div className="ticket-perf absolute inset-0 opacity-[0.06]" aria-hidden />
        <div className="relative">
          <Link to="/login" aria-label="BookFlow home">
            <Logo dark />
          </Link>
        </div>

        <div className="relative max-w-md">
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.22em] text-paper/60">
            Appointment booking, made personal
          </p>
          <h2 className="font-display text-4xl font-bold leading-[1.05] tracking-tight">
            Every appointment is a small promise. BookFlow keeps it.
          </h2>
          <div className="ledger-rule mt-8 h-24 max-w-sm opacity-40" aria-hidden />
          <div className="mt-8 flex flex-wrap gap-2">
            {['No-overlap scheduling', 'Your page, your brand', 'Reminders handled'].map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-paper/25 px-3 py-1 font-mono text-[11px] tracking-wide text-paper/80"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        <p className="relative font-mono text-[11px] tracking-wide text-paper/50">
          Demo business: Lumière Barbers · booking page at /booking/lumiere
        </p>
      </aside>

      {/* Form panel */}
      <main className="flex min-h-dvh flex-col">
        <div className="flex items-center justify-between px-5 py-4 lg:hidden">
          <Link to="/login">
            <Logo />
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-10">
          <div className={cn('w-full max-w-sm')}>
            <p className="mb-3 font-mono text-xs uppercase tracking-[0.22em] text-seal">{eyebrow}</p>
            <h1 className="font-display text-2xl font-bold tracking-tight">{title}</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
            <div className="mt-6">{children}</div>
            {footer ? <div className="mt-6">{footer}</div> : null}
          </div>
        </div>
      </main>
    </div>
  )
}
