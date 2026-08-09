import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, AUTH_EXPIRED_EVENT } from '@/lib/api'
import type {
  AuthSession,
  AuthUser,
  BusinessProfile,
  LoginInput,
  RegisterInput,
} from '@/lib/api-types'
import { queryKeys } from '@/lib/query-keys'

interface AuthContextValue {
  user: AuthUser | null
  business: BusinessProfile | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (input: LoginInput) => Promise<AuthSession>
  register: (input: RegisterInput) => Promise<AuthSession>
  logout: () => Promise<void>
  setSession: (session: AuthSession) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()

  const meQuery = useQuery({
    queryKey: queryKeys.auth.me(),
    queryFn: () => api.get<AuthSession>('/auth/me'),
    retry: false,
    staleTime: Infinity,
  })

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      // Session may already be gone server-side; clear locally regardless.
    }
    queryClient.setQueryData(queryKeys.auth.me(), null)
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'auth' })
  }, [queryClient])

  useEffect(() => {
    const onExpired = (): void => {
      queryClient.setQueryData(queryKeys.auth.me(), null)
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'auth' })
    }
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired)
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired)
  }, [queryClient])

  const value = useMemo<AuthContextValue>(() => {
    const session = meQuery.data ?? null
    return {
      user: session?.user ?? null,
      business: session?.business ?? null,
      isAuthenticated: Boolean(session),
      isLoading: meQuery.isPending,
      login: async (input) => {
        const result = await api.post<AuthSession>('/auth/login', input)
        queryClient.setQueryData(queryKeys.auth.me(), result)
        return result
      },
      register: async (input) => {
        const result = await api.post<AuthSession>('/auth/register', input)
        queryClient.setQueryData(queryKeys.auth.me(), result)
        return result
      },
      logout,
      setSession: (session) => {
        queryClient.setQueryData(queryKeys.auth.me(), session)
      },
    }
  }, [meQuery.data, meQuery.isPending, logout, queryClient])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
