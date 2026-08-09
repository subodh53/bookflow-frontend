import { setupWorker } from 'msw/browser'
import { handlers, fallbackHandler } from '@/mocks/handlers'

export const worker = setupWorker(...handlers, fallbackHandler)
