import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import './Login.css';
import { useAuth } from '../contexts/useAuth';
import { fetchTrendingMovies } from '../services/tmdb';

import { returnPath } from '../lib/clubs';
const BACKDROP_BASE = 'https://image.tmdb.org/t/p/w1280';

export default function Login() {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail } = useAuth();
  const navigate = useNavigate();
  const [search]=useSearchParams();
  const destination=returnPath(search);
  function goBack() {
    // A direct visit may have an external referrer. Only pop an in-app entry.
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate(destination, { replace: true });
  }
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState(() => {
    try {
      return sessionStorage.getItem('cine.native.auth.error') || '';
    } catch { return ''; }
  });
  const [message, setMessage] = useState('');
  const [bgImage, setBgImage] = useState('');
  useEffect(() => {
    try { sessionStorage.removeItem('cine.native.auth.error'); } catch { /* Storage blocked. */ }
  }, []);

  useEffect(() => {
    // Fetch a dynamic trending poster for the background
    fetchTrendingMovies().then(movies => {
      if (movies && movies.length > 0) {
        // Pick a random trending movie
        const randomMovie = movies[Math.floor(Math.random() * Math.min(5, movies.length))];
        setBgImage(`${BACKDROP_BASE}${randomMovie.backdrop_path || randomMovie.poster_path}`);
      }
    }).catch(console.error);
  }, []);

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    if (googleLoading) return;
    setGoogleError('');
    setError('');
    setMessage('');
    setLoading(true);
    try {
      if (mode === 'signin') {
        const { error } = await signInWithEmail(email, password);
        if (error) throw error;
        navigate(destination, { replace: true });
      } else {
        const { error } = await signUpWithEmail(email, password);
        if (error) throw error;
        setMessage('Account created! Check your email to confirm.');
      }
    } catch (err) {
      setError(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    if (loading || googleLoading) return;
    setGoogleLoading(true);
    setGoogleError('');
    setMessage('');
    setError('');
    try {
      try {
        sessionStorage.setItem('cine.return', search.toString());
      } catch { /* The default return route still works without storage. */ }
      const { error } = await signInWithGoogle();
      if (error) throw error;
    } catch (err) {
      setGoogleError(err.message || 'Google sign-in failed. Please try again.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <main className="auth-screen" style={{ '--auth-art': bgImage ? `url(${bgImage})` : 'none' }}>
      <div className="auth-art" aria-hidden="true" />
      <button type="button" className="auth-back" onClick={goBack}>
        <ArrowLeft size={18} aria-hidden="true" /> Back
      </button>
      <section className="auth-content" aria-labelledby="auth-title">
        <header className="auth-heading">
          <img src="/brand-mark.png" alt="CineSwipe" width="56" height="56" />
          <h1 id="auth-title">{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h1>
          <p>{mode === 'signin' ? 'Sign in to your film library.' : 'Discover films and find your people.'}</p>
        </header>
        <div className="auth-card">
          <div className="auth-toggle" role="group" aria-label="Authentication mode">
            <button type="button" aria-pressed={mode === 'signin'} onClick={() => { setMode('signin'); setError(''); setMessage(''); }}>Sign in</button>
            <button type="button" aria-pressed={mode === 'signup'} onClick={() => { setMode('signup'); setError(''); setMessage(''); }}>Sign up</button>
          </div>
          <button type="button" disabled={loading || googleLoading} aria-busy={googleLoading} onClick={handleGoogle} className="auth-google">
            <svg aria-hidden="true" className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            {googleLoading ? 'Connecting…' : 'Continue with Google'}
          </button>
          {googleError && <p role="alert" className="auth-error">{googleError}</p>}
          <div className="auth-divider"><span>or continue with email</span></div>
          <form onSubmit={handleEmailAuth} className="auth-form">
            <label>Email address
              <input type="email" placeholder="you@example.com" autoComplete="email"
                value={email} onChange={e => setEmail(e.target.value)} required />
            </label>
            <label>Password
              <input type="password" placeholder="Enter your password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password} onChange={e => setPassword(e.target.value)} required />
            </label>
            {error && <p role="alert" className="auth-error">{error}</p>}
            {message && <p role="status" className="auth-message">{message}</p>}
            <button type="submit" className="auth-submit" disabled={loading || googleLoading}>
              {loading ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
            </button>
          </form>
        </div>
        <button type="button" onClick={() => navigate('/', { replace: true })} className="auth-guest">Continue as guest <span aria-hidden="true">→</span></button>
      </section>
    </main>
  );
}
