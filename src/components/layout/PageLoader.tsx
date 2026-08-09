import { cn } from '@/lib/cn'

export function PageLoader({ className }: { className?: string }) {
  return (
    <div className={cn('flex min-h-[40vh] items-center justify-center', className)} role="status" aria-label="Loading">
      <span className="relative flex size-9">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-seal/30" />
        <span className="relative inline-flex size-9 items-center justify-center rounded-full border-2 border-seal text-xs font-bold text-seal">
          BF
        </span>
      </span>
    </div>
  )
}
