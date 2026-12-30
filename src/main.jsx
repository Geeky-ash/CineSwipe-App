import { monitor } from './lib/metrics';
import { matchId } from './lib/match';
import './community.css';
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import './index.css'
import App from './App.jsx'

/* ── Capacitor Native Setup ──────────────────────────────────────────────── */
if (Capacitor.isNativePlatform()) {
  // Dark status bar blending into #000000 Neon Noir theme
  StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  StatusBar.setBackgroundColor({ color: '#000000' }).catch(() => {});
  StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
}

monitor();
try {
  const room = sessionStorage.getItem('cine.match');
  if (matchId(room) && location.pathname === '/' && (location.hash.includes('access_token=') || location.search.includes('code='))) {
    sessionStorage.removeItem('cine.match');
    history.replaceState(null,'','/match/'+room+location.search+location.hash);
  }
} catch { /* Storage may be blocked. Continue with the default route. */ }
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
