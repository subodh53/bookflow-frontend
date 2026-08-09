import { cn } from '@/lib/cn'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn('size-6', className)}>
      <rect x="2" y="3.5" width="20" height="17" rx="3" fill="currentColor" />
      <path
        d="M8 7.5v9M16 7.5v9M5 12h14"
        stroke="var(--color-paper)"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.92"
      />
    </svg>
  )
}

export function Logo({ className, dark = false }: { className?: string; dark?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight',
        dark ? 'text-paper' : 'text-ink',
        className,
      )}
    >
      <LogoMark className={dark ? 'text-seal' : 'text-ink'} />
      BookFlow
    </span>
  )
}
