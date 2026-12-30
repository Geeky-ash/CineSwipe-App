import { createClient } from '@supabase/supabase-js'
import { startGoogleLogin } from './googleLogin'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || ''
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('[Supabase] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY — auth features will not work.')
}

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null

export function signInWithGoogle() {
  return startGoogleLogin(supabase, supabaseUrl, supabaseAnonKey, window.location.origin)
}

