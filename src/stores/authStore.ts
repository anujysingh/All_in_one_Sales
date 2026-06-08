import { create } from 'zustand'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

interface AuthState {
  user: User | null
  session: Session | null
  isAuthenticated: boolean
  // True until the initial session check completes — gates protected routes.
  isInitializing: boolean
  setSession: (session: Session | null) => void
  initialize: () => Promise<void>
  logout: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  session: null,
  isAuthenticated: false,
  isInitializing: true,

  setSession: (session) =>
    set({
      session,
      user: session?.user ?? null,
      isAuthenticated: !!session,
    }),

  initialize: async () => {
    try {
      const { data } = await supabase.auth.getSession()
      set({
        session: data.session,
        user: data.session?.user ?? null,
        isAuthenticated: !!data.session,
      })

      // Keep the store in sync with Supabase auth events (login, logout, refresh).
      supabase.auth.onAuthStateChange((_event, session) => {
        set({
          session,
          user: session?.user ?? null,
          isAuthenticated: !!session,
        })
      })
    } catch (err) {
      // Never leave the app stuck on the loading spinner — fall through to the
      // login screen if Supabase is unreachable/misconfigured.
      console.error('[Auth] Failed to initialize session:', err)
    } finally {
      set({ isInitializing: false })
    }
  },

  logout: async () => {
    await supabase.auth.signOut()
    set({ user: null, session: null, isAuthenticated: false })
  },
}))
