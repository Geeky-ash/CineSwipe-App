import { useEffect, useState } from 'react';
import { supabase, signInWithGoogle } from '../lib/supabase';

import { AuthContext } from './useAuth';

export function AuthProvider({ children }) {
  const [session, setSession] = useState(supabase ? undefined : null); // undefined = loading

  useEffect(() => {
    if (!supabase) return;
    // INITIAL_SESSION also covers restoration without a second racing request.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, nextSession) => {
      setSession(nextSession);
    });
    return () => subscription.unsubscribe();
  }, []);

  const signInWithEmail = (email, password) => {
    if (!supabase) return Promise.reject(new Error('Supabase not configured'));
    return supabase.auth.signInWithPassword({ email, password });
  };

  const signUpWithEmail = (email, password) => {
    if (!supabase) return Promise.reject(new Error('Supabase not configured'));
    return supabase.auth.signUp({ email, password });
  };

  const signOut = () => {
    if(session?.user) {
      localStorage.removeItem('offline.'+session.user.id);
      localStorage.removeItem('cache.'+session.user.id);
    }
    if (!supabase) return Promise.resolve();
    return supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ session, signInWithGoogle, signInWithEmail, signUpWithEmail, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
