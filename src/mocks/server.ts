import { setupServer } from 'msw/node'
import { handlers, fallbackHandler } from '@/mocks/handlers'

export const server = setupServer(...handlers, fallbackHandler)
