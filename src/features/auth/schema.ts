import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
})

export type LoginValues = z.infer<typeof loginSchema>

export const registerSchema = z.object({
  businessName: z.string().min(2, 'Give your business a name.'),
  ownerName: z.string().min(2, 'Tell us your name.'),
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  timezone: z.string().min(1, 'Pick a timezone.'),
})

export type RegisterValues = z.infer<typeof registerSchema>

export const forgotPasswordSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
})

export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>
