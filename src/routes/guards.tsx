import { lazy, Suspense, type ComponentType, type ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '@/providers/AuthProvider'
import { PageLoader } from '@/components/layout/PageLoader'

export function lazyElement(
  importFn: () => Promise<{ default: ComponentType }>,
): ReactNode {
  const Component = lazy(importFn)
  return (
    <Suspense fallback={<PageLoader className="min-h-dvh" />}>
      <Component />
    </Suspense>
  )
}

export function RequireAuth() {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()
  if (isLoading) return <PageLoader className="min-h-dvh" />
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  return <Outlet />
}

export function RequireAdmin() {
  const { user, isAuthenticated, isLoading } = useAuth()
  const location = useLocation()
  if (isLoading) return <PageLoader className="min-h-dvh" />
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (user?.role !== 'SUPER_ADMIN') return <Navigate to="/dashboard" replace />
  return <Outlet />
}

/** Directs business owners to /dashboard/setup until they finish onboarding. */
export function DashboardGate() {
  const { user, business, isLoading } = useAuth()
  if (isLoading) return <PageLoader className="min-h-dvh" />
  if (user?.role === 'SUPER_ADMIN') return <Navigate to="/admin" replace />
  if (business && !business.setupComplete) return <Navigate to="/dashboard/setup" replace />
  return <Outlet />
}

/** Keeps signed-in users out of the setup wizard once it's complete. */
export function WizardGate() {
  const { user, business, isLoading } = useAuth()
  if (isLoading) return <PageLoader className="min-h-dvh" />
  if (user?.role === 'SUPER_ADMIN') return <Navigate to="/admin" replace />
  if (business?.setupComplete) return <Navigate to="/dashboard" replace />
  return <Outlet />
}

export function RedirectIfAuthed() {
  const { user, isAuthenticated, isLoading } = useAuth()
  if (isLoading) return <PageLoader className="min-h-dvh" />
  if (isAuthenticated) {
    return <Navigate to={user?.role === 'SUPER_ADMIN' ? '/admin' : '/dashboard'} replace />
  }
  return <Outlet />
}
