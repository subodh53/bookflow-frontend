import { z } from 'zod'

export const bookingDetailsSchema = z.object({
  name: z.string().min(2, 'Enter your name.'),
  email: z.string().email('Enter a valid email address.'),
  phone: z.string().min(6, 'Enter a phone number so we can reach you.'),
  notes: z.string().max(500, 'Keep notes under 500 characters.').optional(),
})

export type BookingDetailsValues = z.infer<typeof bookingDetailsSchema>

export const checkoutCardSchema = z.object({
  cardName: z.string().min(2, 'Enter the name on the card.'),
  cardNumber: z.string().regex(/^\d{16}$/, 'Enter a 16-digit card number.'),
  expiry: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Use MM/YY format.'),
  cvc: z.string().regex(/^\d{3,4}$/, 'Enter the 3 or 4 digit code.'),
})

export type CheckoutCardValues = z.infer<typeof checkoutCardSchema>
