import { createClient } from '@supabase/supabase-js'
import { startGoogleLogin } from './googleLogin'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { ANDROID_CALLBACK, PENDING_LOGIN, completeNativeLogin } from './nativeAuth'
import { returnPath } from './clubs'

const nativeAndroid = Capacitor.getPlatform() === 'android' && Capacitor.isNativePlatform()
const NativeAuth = registerPlugin('NativeAuth')

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || ''
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('[Supabase] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY — auth features will not work.')
}

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey, nativeAndroid
    ? { auth: { flowType: 'pkce', detectSessionInUrl: false } }
    : {})
  : null

export async function signInWithGoogle() {
  if (!nativeAndroid) return startGoogleLogin(supabase, supabaseUrl, supabaseAnonKey, window.location.origin)
  const search = window.location.search
  localStorage.setItem(PENDING_LOGIN, JSON.stringify({ started: Date.now(), search }))
  try {
    const result = await startGoogleLogin(supabase, supabaseUrl, supabaseAnonKey, ANDROID_CALLBACK,
      url => NativeAuth.open({ url }))
    if (result.error) localStorage.removeItem(PENDING_LOGIN)
    return result
  } catch (error) {
    localStorage.removeItem(PENDING_LOGIN)
    throw error
  }
}

export function installNativeAuthCallback() {
  if (!nativeAndroid || !supabase) return
  NativeAuth.addListener('authCallback', async ({ url }) => {
    const result = await completeNativeLogin(supabase, url, localStorage)
    if (result.ignored) return
    if (result.success) {
      sessionStorage.removeItem('cine.return')
      window.location.replace(returnPath(result.search))
    } else {
      sessionStorage.setItem('cine.native.auth.error', 'Google sign-in could not be completed. Please try again.')
      window.location.replace('/login' + (result.search || ''))
    }
  }).catch(() => { /* Older native builds cannot receive OAuth callbacks. */ })
}

