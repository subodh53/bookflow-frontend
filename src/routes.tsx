import { createBrowserRouter, Navigate } from 'react-router'
import {
  DashboardGate,
  lazyElement,
  RedirectIfAuthed,
  RequireAdmin,
  RequireAuth,
  WizardGate,
} from '@/routes/guards'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { PublicOutlet } from '@/components/layout/PublicOutlet'

export const router = createBrowserRouter([
  {
    element: <RedirectIfAuthed />,
    children: [
      { path: '/login', element: lazyElement(() => import('@/pages/auth/LoginPage')) },
      { path: '/register', element: lazyElement(() => import('@/pages/auth/RegisterPage')) },
      { path: '/forgot-password', element: lazyElement(() => import('@/pages/auth/ForgotPasswordPage')) },
    ],
  },
  {
    element: <PublicOutlet />,
    children: [
      { path: '/booking/:slug', element: lazyElement(() => import('@/pages/booking/BookingPage')) },
      {
        path: '/booking/:slug/checkout/:appointmentId',
        element: lazyElement(() => import('@/pages/booking/CheckoutPage')),
      },
      {
        path: '/booking/:slug/confirm/:appointmentId',
        element: lazyElement(() => import('@/pages/booking/ConfirmationPage')),
      },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <DashboardGate />,
        children: [
          {
            element: <DashboardLayout />,
            children: [
              { path: '/dashboard', element: <Navigate to="/dashboard/today" replace /> },
              {
                path: '/dashboard/today',
                element: lazyElement(() => import('@/pages/dashboard/DashboardOverviewPage')),
              },
              {
                path: '/dashboard/calendar',
                element: lazyElement(() => import('@/pages/dashboard/CalendarPage')),
              },
              {
                path: '/dashboard/appointments',
                element: lazyElement(() => import('@/pages/dashboard/AppointmentsPage')),
              },
              {
                path: '/dashboard/customers',
                element: lazyElement(() => import('@/pages/dashboard/CustomersPage')),
              },
              {
                path: '/dashboard/services',
                element: lazyElement(() => import('@/pages/dashboard/ServicesPage')),
              },
              {
                path: '/dashboard/availability',
                element: lazyElement(() => import('@/pages/dashboard/AvailabilityPage')),
              },
              {
                path: '/dashboard/settings',
                element: lazyElement(() => import('@/pages/dashboard/SettingsPage')),
              },
              {
                path: '/dashboard/analytics',
                element: lazyElement(() => import('@/pages/dashboard/AnalyticsPage')),
              },
            ],
          },
        ],
      },
      {
        element: <WizardGate />,
        children: [
          {
            path: '/dashboard/setup',
            element: lazyElement(() => import('@/pages/setup/SetupWizardPage')),
          },
        ],
      },
    ],
  },
  {
    element: <RequireAdmin />,
    children: [
          {
            element: <DashboardLayout />,
            children: [
              { path: '/admin', element: <Navigate to="/admin/businesses" replace /> },
              {
                path: '/admin/businesses',
                element: lazyElement(() => import('@/pages/admin/AdminBusinessesPage')),
              },
        ],
      },
    ],
  },
  { path: '*', element: lazyElement(() => import('@/pages/NotFoundPage')) },
])
