import { useCallback, useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { discoverPage } from '../services/catalogue';
import { defaults, newMovies, rankMovies, readSetting, remember } from '../lib/discovery';
import { Filters } from '../components/MovieTools';
import { track } from '../lib/metrics';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/useAuth';
import { useVibe } from '../contexts/useVibe';
import SwipeDeck from '../components/SwipeDeck';
import VibeCheck from '../components/VibeCheck';


export default function Feed() {
  const { session } = useAuth();
  const { currentVibe, activeVibe } = useVibe();
  const userId = session?.user?.id;
  const [filters, setFilters] = useState(defaults);
  return <MovieFeed key={JSON.stringify([activeVibe,userId,filters])} {...{currentVibe,userId,filters,setFilters}} />;
}

function MovieFeed({currentVibe, userId, filters, setFilters}) {
  const navigate = useNavigate();
  const storageKey = 'cine.preferences.' + (userId || 'guest');
  const [history, setHistory] = useState(() => readSetting(storageKey, []));
  const preferences = useRef(history);
  const [heroMovies, setHeroMovies] = useState([]);
  const [page, setPage] = useState(1);
  const [loadError, setLoadError] = useState(false);
  const [editing, setEditing] = useState(false);
  const [last, setLast] = useState(null);
  const [saveStatus, setSaveStatus] = useState(null);
  const [revision, setRevision] = useState(0);
  const seen = useRef(new Set());
  const glowColor = currentVibe?.color || '#ff8aa9';
  const more = heroMovies.length < 6 && page > 0 && !loadError;
  const loading = more && heroMovies.length === 0;

  useEffect(() => {
    if (!more) return;
    const abort = new AbortController();
    discoverPage(filters, currentVibe?.genreIds, page, abort.signal).then(data => {
      if (abort.signal.aborted) return;
      const next = rankMovies(newMovies(data.results, seen.current), preferences.current);
      setHeroMovies(prev => [...prev, ...next]);
      setPage(page < Math.min(data.total_pages, 500) ? page+1 : 0);
    }).catch(() => {
      if (!abort.signal.aborted) {
        setLoadError(true);
        track('catalogue_error');
      }
    });
    return () => abort.abort();
  }, [more, page, filters, currentVibe]);

  useEffect(() => { preferences.current = history; remember(storageKey, history); }, [history, storageKey]);
  useEffect(() => {
    if (!saveStatus || saveStatus.pending) return;
    const timer = setTimeout(() => setSaveStatus(null), 2500);
    return () => clearTimeout(timer);
  }, [saveStatus]);

  const handleSwipe = useCallback((movie, direction) => {
    const entry = { movie, history };
    const updated = [...history.slice(-99), {genres:movie.genre_ids || [], direction}];
    track(direction === 1 ? 'like' : 'skip');
    setHistory(updated);
    setHeroMovies(prev => rankMovies(prev.filter(m=>m.id!==movie.id), updated));
    if (direction === 1 && userId) {
      const pending = {message:'Saving…', pending:true};
      setSaveStatus(pending);
      entry.write = Promise.resolve(supabase.from('Watchlist').upsert({
        user_id:userId, movie_id:movie.id, title:movie.title, poster_path:movie.poster_path,
      }, {onConflict:'user_id,movie_id',ignoreDuplicates:true}).select('id')).catch(()=>({error:true}));
      entry.write.then(({error}) => {
        setSaveStatus(current => current === pending ? {message:error ? 'Save failed. Undo to retry.' : 'Saved to watchlist'} : current);
      });
    } else setSaveStatus(direction === 1 ? {message:'Taste updated. Sign in to save.'} : null);
    setLast(entry);
  }, [history,userId]);

  async function undo() {
    if (!last) return;
    setLast(null);
    setRevision(n=>n+1);
    setHeroMovies(prev => [last.movie, ...prev]);
    setHistory(last.history);
    setSaveStatus(null);
    if (!last.write) return;
    const {data} = await last.write;
    if (data?.[0]?.id) {
      const {error} = await supabase.from('Watchlist').delete().eq('user_id',userId).eq('id',data[0].id);
      if (error) setSaveStatus({message:'Card restored. Remove the save in Profile.'});
    }
  }

  return (
    <main className="relative isolate mx-auto grid lg:grid-cols-[minmax(0,3fr)_minmax(280px,1fr)] max-w-[1800px] min-h-[100dvh] pt-16 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <div className="cine-ambient" aria-hidden="true" style={{backgroundImage:heroMovies[0]?.backdrop_path ? 'url(https://image.tmdb.org/t/p/w300'+heroMovies[0].backdrop_path+')' : 'none'}} />
      {editing && <Filters filters={filters} close={()=>setEditing(false)} apply={setFilters} resetTaste={()=>{setHistory([]);setLast(null);}} />}
      {saveStatus && (
        <div role="status" className="pointer-events-none fixed top-32 left-1/2 -translate-x-1/2 z-50 w-max max-w-[90vw] px-5 py-2 rounded-full bg-surface-container-high font-bold text-sm shadow-lg">
          {saveStatus.message}
        </div>
      )}
      <section aria-label="Swipe movies" className="relative flex items-center justify-center overflow-hidden px-4 sm:px-8 lg:px-10 pb-5 lg:pb-12">
        <div className="w-full max-w-lg lg:max-w-5xl">
          <div className="flex items-center justify-between gap-2 h-14 lg:h-[72px]">
            <div className="flex gap-2">
              <button className="cine-tool" aria-label="Undo last swipe" title="Undo last swipe" disabled={!last} onClick={undo}><span className="material-symbols-outlined">undo</span><span className="hidden sm:inline">Undo</span></button>
              <button className="cine-tool" aria-label="Filter movies" title="Filter movies" onClick={()=>setEditing(true)}><span className="material-symbols-outlined">filter_list</span><span className="hidden sm:inline">Filters</span>{Object.values(filters).filter(Boolean).length || ''}</button>
              <button className="cine-tool text-primary" aria-label="Movie Match" title="Movie Match" onClick={()=>navigate('/match')}><span className="material-symbols-outlined">group</span><span className="hidden sm:inline">Match</span></button>
            </div>
            <VibeCheck />
          </div>
          <div
            className="relative isolate rounded-[28px] h-[clamp(350px,calc(100dvh-224px-env(safe-area-inset-bottom)),780px)] lg:h-[clamp(390px,calc(100dvh-208px),850px)]"
            style={{ boxShadow: `0 18px 70px -18px ${glowColor}42` }}
          >
            {loading ? <div role="status" aria-label="Loading movies" className="cine-skeleton h-full rounded-[28px]" /> : (
              <>
                <SwipeDeck key={revision} movies={heroMovies} onSwipe={handleSwipe} />
                {heroMovies.length === 0 && (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-surface-container-low rounded-[28px] text-center px-6 ghost-border">
                    <span className="material-symbols-outlined text-4xl mb-4">{loadError ? 'cloud_off' : 'movie'}</span>
                    <h3 className="font-headline font-bold text-2xl mb-2">{loadError ? 'Movies unavailable' : 'Caught up!'}</h3>
                    {loadError && <button className="cine-pill mb-3" onClick={()=>setLoadError(false)}>Retry</button>}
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
