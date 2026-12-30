import { useCallback, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchMoviesByGenres } from '../services/tmdb';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/useAuth';
import { useVibe } from '../contexts/useVibe';
import SwipeDeck from '../components/SwipeDeck';
import VibeCheck from '../components/VibeCheck';

export default function Feed() {
  const { session } = useAuth();
  const { currentVibe } = useVibe();
  const userId = session?.user?.id;
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [heroMovies, setHeroMovies] = useState([]);
  const [saveStatus, setSaveStatus] = useState(null);

  const glowColor = currentVibe ? currentVibe.color : '#ff8aa9';

  useEffect(() => {
    let active = true;
    async function loadData() {
      try {
        setLoading(true);
        setLoadError(false);
        if (!import.meta.env.VITE_TMDB_API_KEY) throw new Error('Missing VITE_TMDB_API_KEY');
        const discover = await fetchMoviesByGenres(currentVibe?.genreIds ?? [28, 12, 878]);
        if (active) setHeroMovies(discover.filter((m) => m.poster_path));
      } catch (e) {
        if (active) {
          setLoadError(true);
          setHeroMovies([]);
          console.error('Failed to load TMDB data:', e);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => { active = false; };
  }, [currentVibe]);

  const handleSwipe = useCallback(async (movie, direction) => {
    setHeroMovies(prev => prev[0]?.id === movie.id ? prev.slice(1) : prev);
    if (direction !== 1) return;
    if (!userId) {
      setSaveStatus({ message: 'Sign in to save movies' });
      return;
    }
    // Multiple saves may be in flight. Only the latest owns the status message.
    const pending = { message: 'Saving...', pending: true };
    setSaveStatus(pending);
    let message;
    try {
      const { error } = await supabase.from('Watchlist').upsert({
        movie_id: movie.id,
        title: movie.title,
        poster_path: movie.poster_path,
        user_id: userId,
        created_at: new Date().toISOString(),
      }, { onConflict: 'user_id,movie_id' });
      if (error) throw error;
      message = 'Added to watchlist';
    } catch {
      message = 'Could not save movie';
    }
    setSaveStatus(current => current === pending ? { message } : current);
  }, [userId]);

  useEffect(() => {
    if (!saveStatus || saveStatus.pending) return;
    const timer = setTimeout(() => setSaveStatus(null), 2000);
    return () => clearTimeout(timer);
  }, [saveStatus]);

  return (
    <main className="relative mx-auto grid lg:grid-cols-[minmax(0,3fr)_minmax(280px,1fr)] max-w-[1800px] min-h-[100dvh] pt-16 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0">
      {saveStatus && (
        <div role="status" className="pointer-events-none fixed top-32 left-1/2 -translate-x-1/2 z-50 w-max max-w-[90vw] px-5 py-2 rounded-full bg-surface-container-high font-bold text-sm shadow-lg">
          {saveStatus.message}
        </div>
      )}
      <section aria-label="Swipe movies" className="relative flex items-center justify-center overflow-hidden px-4 sm:px-8 lg:px-10 pb-5 lg:pb-12">
        <div className="w-full max-w-lg lg:max-w-5xl">
          <div className="flex items-center justify-between gap-2 h-14 lg:h-[72px]">
            <div className="flex gap-4 text-xs font-bold text-on-surface-variant">
              <span>← Skip</span>
              <span>Save →</span>
            </div>
            <VibeCheck />
          </div>
          <div
            className="relative isolate rounded-[28px] h-[clamp(350px,calc(100dvh-224px-env(safe-area-inset-bottom)),780px)] lg:h-[clamp(390px,calc(100dvh-208px),850px)]"
            style={{ boxShadow: `0 18px 70px -18px ${glowColor}42` }}
          >
            {loading ? <div role="status" className="grid place-items-center h-full rounded-[28px] bg-surface-container-low text-on-surface-variant">Loading movies…</div> : (
              <>
                <SwipeDeck movies={heroMovies} onSwipe={handleSwipe} />
                {heroMovies.length === 0 && (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-surface-container-low rounded-[28px] text-center px-6 ghost-border">
                    <span className="material-symbols-outlined text-4xl mb-4">{loadError ? 'cloud_off' : 'movie'}</span>
                    <h3 className="font-headline font-bold text-2xl mb-2">{loadError ? 'Movies unavailable' : 'Caught up!'}</h3>
                    <p className="text-on-surface-variant">{loadError ? 'Check your connection and TMDB configuration.' : 'Try another mood.'}</p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>
      <aside className="hidden lg:flex flex-col justify-center border-l border-white/10 bg-surface-dim px-5 xl:px-8 py-8">
        <h2 className="font-headline text-3xl font-black tracking-tight leading-tight mb-8">
          Your<br />Library
        </h2>

        <div className="flex flex-col gap-3">
          <button onClick={() => navigate('/profile')} className="flex items-center gap-4 p-4 rounded-2xl hover:bg-surface-container-high transition-colors text-left group">
            <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary transition-colors">favorite</span>
            <div>
              <h3 className="font-headline font-bold text-lg">My Watchlist</h3>
              <p className="font-body text-xs text-on-surface-variant">Saved for later</p>
            </div>
          </button>

          <button onClick={() => navigate('/cinesnaps')} className="flex items-center gap-4 p-4 rounded-2xl hover:bg-surface-container-high transition-colors text-left group">
            <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary transition-colors">play_circle</span>
            <div>
              <h3 className="font-headline font-bold text-lg">CineSnaps</h3>
              <p className="font-body text-xs text-on-surface-variant">Explore movie trailers</p>
            </div>
          </button>

          <button onClick={() => navigate('/profile', { state: { tab: 'actors' } })} className="flex items-center gap-4 p-4 rounded-2xl hover:bg-surface-container-high transition-colors text-left group">
            <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary transition-colors">person_play</span>
            <div>
              <h3 className="font-headline font-bold text-lg">Saved Actors</h3>
              <p className="font-body text-xs text-on-surface-variant">Your favorites</p>
            </div>
          </button>

          <div className="h-px w-full bg-white/5 my-4" />

          <button onClick={() => navigate('/profile', { state: { settings: true } })} className="flex items-center gap-4 p-4 rounded-2xl hover:bg-surface-container-high transition-colors text-left group">
            <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary transition-colors">settings</span>
            <div>
              <h3 className="font-headline font-bold text-lg">Settings</h3>
              <p className="font-body text-xs text-on-surface-variant">Preferences & Account</p>
            </div>
          </button>
        </div>
      </aside>
    </main>
  );
}
