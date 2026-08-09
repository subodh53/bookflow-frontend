import { http } from 'msw'
import { authHandlers } from '@/mocks/handlers/auth'
import { businessHandlers } from '@/mocks/handlers/business'
import { serviceHandlers } from '@/mocks/handlers/services'
import { availabilityHandlers } from '@/mocks/handlers/availability'
import { appointmentHandlers } from '@/mocks/handlers/appointments'
import { customerHandlers, paymentHandlers } from '@/mocks/handlers/customers'
import { dashboardHandlers } from '@/mocks/handlers/dashboard'
import { adminHandlers } from '@/mocks/handlers/admin'

export const handlers = [
  ...authHandlers,
  ...businessHandlers,
  ...serviceHandlers,
  ...availabilityHandlers,
  ...appointmentHandlers,
  ...customerHandlers,
  ...paymentHandlers,
  ...dashboardHandlers,
  ...adminHandlers,
]

/** 404 for any other /api/v1 path — keeps contract surprises visible in dev. */
export const fallbackHandler = http.all('/api/v1/*', () =>
  new Response(JSON.stringify({ success: false, error: { code: 'NOT_FOUND', message: 'Unknown endpoint.' } }), {
    status: 404,
    headers: { 'Content-Type': 'application/json' },
  }),
)
