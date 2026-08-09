import { useMemo } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { AuthShell } from '@/components/auth/AuthShell'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/providers/AuthProvider'
import { ApiError } from '@/lib/api'
import { loginSchema, type LoginValues } from '@/features/auth/schema'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()

  const from = useMemo(() => {
    const state = location.state as { from?: string } | null
    if (state?.from) return state.from
    return '/dashboard'
  }, [location.state])

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onBlur',
    defaultValues: { email: '', password: '' },
  })

  async function onSubmit(values: LoginValues): Promise<void> {
    try {
      await login(values)
      navigate(from, { replace: true })
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Something went wrong. Try again.'
      toast.error(message)
    }
  }

  return (
    <AuthShell
      eyebrow="Sign in"
      title="Welcome back"
      description="Open the ledger and get to the day."
      footer={
        <p className="text-center text-sm text-muted-foreground">
          New to BookFlow?{' '}
          <Link to="/register" className="font-semibold text-seal hover:underline">
            Create your page
          </Link>
        </p>
      }
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <Input
                    type="password"
                    placeholder="••••••••"
                    autoComplete="current-password"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex items-center justify-between">
            <Link
              to="/forgot-password"
              className="text-sm font-medium text-muted-foreground hover:text-ink"
            >
              Forgot password?
            </Link>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </div>
        </form>
      </Form>

      <Alert className="mt-6 bg-secondary/50" variant="default">
        <AlertDescription className="text-xs text-muted-foreground">
          Demo account — <span className="font-semibold text-ink">demo@lumiere.test</span> /
          password <span className="font-semibold text-ink">demo1234</span>
        </AlertDescription>
      </Alert>
    </AuthShell>
  )
}
