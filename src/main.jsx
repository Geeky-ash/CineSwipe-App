import { monitor } from './lib/metrics';
import { returnPath } from './lib/clubs';
import './community.css';
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import './index.css'
import './studio.css'
import App from './App.jsx'
import { installNativeAuthCallback } from './lib/supabase'

/* ── Capacitor Native Setup ──────────────────────────────────────────────── */
if (Capacitor.isNativePlatform()) {
  // Dark status bar blending into #000000 Neon Noir theme
  StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  StatusBar.setBackgroundColor({ color: '#000000' }).catch(() => {});
  StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
}

monitor();
installNativeAuthCallback();
try {
  const destination = returnPath(sessionStorage.getItem('cine.return') || '');
  if (location.pathname === '/' && (location.hash.includes('access_token=') || location.search.includes('code='))) {
    sessionStorage.removeItem('cine.return');
    const url = new URL(destination, location.origin);
    new URLSearchParams(location.search).forEach((value,key) => url.searchParams.set(key,value));
    history.replaceState(null,'',url.pathname+url.search+location.hash);
  }
} catch { /* Storage may be blocked. Continue with the default route. */ }
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
