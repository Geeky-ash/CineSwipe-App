import { createContext, useContext } from 'react';

export const VibeContext = createContext(null);

export function useVibe() {
  const ctx = useContext(VibeContext);
  if (!ctx) throw new Error('useVibe must be inside <VibeProvider>');
  return ctx;
}
