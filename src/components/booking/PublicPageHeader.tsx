import { Link } from 'react-router'
import { ArrowLeft } from 'lucide-react'

/** Brand strip shown above the public booking flow. */
export function PublicPageHeader({
  name,
  tagline,
  muted = false,
}: {
  name: string
  tagline?: string | null
  muted?: boolean
}) {
  return (
    <header className="relative overflow-hidden bg-ink text-paper">
      <div className="ticket-perf absolute inset-0 opacity-[0.06]" aria-hidden />
      <div className="relative mx-auto flex w-full max-w-2xl items-start justify-between gap-4 px-5 py-8">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-paper/50">
            {muted ? 'Booking confirmed' : 'Book an appointment'}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {name}
          </h1>
          {tagline ? <p className="mt-1 text-sm text-paper/70">{tagline}</p> : null}
        </div>
        <Link
          to="/login"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-paper/25 px-3 py-1.5 font-mono text-[11px] tracking-wide text-paper/80 transition-colors hover:bg-paper/10"
        >
          <ArrowLeft className="size-3.5" />
          Owner? Sign in
        </Link>
      </div>
    </header>
  )
}
