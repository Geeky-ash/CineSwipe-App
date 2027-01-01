import { useCallback, useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { discoverPage } from '../services/catalogue';
import { defaults, newMovies, rankMovies, readSetting, remember } from '../lib/discovery';
import { Filters } from '../components/MovieTools';
import { track } from '../lib/metrics';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/useAuth';
import { useVibe } from '../contexts/useVibe';
import SwipeDeck from '../components/SwipeDeck';
import { Bookmark, Clapperboard, Drama, Settings2, ChevronRight, Layers } from 'lucide-react';
import { taste, votesFor } from '../services/taste';
import { restoreDeck } from '../lib/tasteJournal';
import './Feed.css';
import VibeCheck from '../components/VibeCheck';


export default function Feed() {
  const { session } = useAuth();
  const { currentVibe, activeVibe } = useVibe();
  const userId = session?.user?.id;
  const [filters, setFilters] = useState(()=>readSetting('cine.filters',defaults));
  useEffect(()=>remember('cine.filters',filters),[filters]);
  return <MovieFeed key={JSON.stringify([activeVibe,userId,filters])} {...{currentVibe,userId,filters,setFilters}} />;
}

function MovieFeed({currentVibe, userId, filters, setFilters}) {
  const navigate = useNavigate();
  const enabled = useRef(null);
  const [syncError,setSyncError] = useState(false);
  useEffect(()=>{
    if (!userId) return;
    enabled.current = taste(userId,'list').then(data=>data.enabled).catch(()=>null);
  },[userId]);
  const storageKey = 'cine.preferences.' + (userId || 'guest');
  const [history, setHistory] = useState(() => readSetting(storageKey, []));
  const filter=JSON.stringify([filters,currentVibe?.genreIds]);
  const [resume]=useState(()=>restoreDeck(readSetting(storageKey+'.deck',null),filter,Date.now()));
  const [ratings]=useState(()=>readSetting('journal.'+userId,[]));
  const preferences = useRef(history);
  const [heroMovies, setHeroMovies] = useState(resume.movies);
  const [page, setPage] = useState(resume.page);
  const [loadError, setLoadError] = useState(false);
  const [editing, setEditing] = useState(false);
  const [last, setLast] = useState(null);
  const [saveStatus, setSaveStatus] = useState(null);
  const [revision, setRevision] = useState(0);
  const seen = useRef(new Set([...history,...ratings,...resume.movies].map(m=>m.id)));
  useEffect(()=>{
    remember(storageKey+'.deck',{filter,page,movies:heroMovies,until:Date.now()+86400000});
  },[storageKey,filter,page,heroMovies]);
  const more = heroMovies.length < 6 && page > 0 && !loadError;
  const loading = more && heroMovies.length === 0;

  useEffect(() => {
    if (!more) return;
    const abort = new AbortController();
    discoverPage(filters, currentVibe?.genreIds, page, abort.signal).then(data => {
      if (abort.signal.aborted) return;
      const next = rankMovies(newMovies(data.results, seen.current), [...preferences.current,...ratings]);
      setHeroMovies(prev => [...prev, ...next]);
      setPage(page < Math.min(data.total_pages, 500) ? page+1 : 0);
    }).catch(() => {
      if (!abort.signal.aborted) {
        setLoadError(true);
        track('catalogue_error');
      }
    });
    return () => abort.abort();
  }, [more, page, filters, currentVibe, ratings]);

  useEffect(() => { preferences.current = history; remember(storageKey, history); }, [history, storageKey]);
  useEffect(() => {
    if (!saveStatus || saveStatus.pending) return;
    const timer = setTimeout(() => setSaveStatus(null), 2500);
    return () => clearTimeout(timer);
  }, [saveStatus]);

  const handleSwipe = useCallback((movie, direction) => {
    const entry = { movie, history };
    if (userId) {
      entry.vote = votesFor(userId).vote(enabled.current, movie.id, direction);
      entry.vote.saved.catch(()=>setSyncError(true));
      enabled.current?.then(value=>{if(value===null) setSyncError(true);});
    }
    const updated = [...history.slice(-1999), {id:movie.id,title:movie.title,at:Date.now(),genres:movie.genre_ids || [], direction}];
    track(direction === 1 ? 'like' : 'skip');
    setHistory(updated);
    setHeroMovies(prev => rankMovies(prev.filter(m=>m.id!==movie.id), [...updated,...ratings]));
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
  }, [history,userId,ratings]);

  async function undo() {
    if (!last) return;
    setLast(null);
    setRevision(n=>n+1);
    setHeroMovies(prev => [last.movie, ...prev]);
    setHistory(last.history);
    setSaveStatus(null);
    last.vote?.undo().catch(()=>setSyncError(true));
    if (!last.write) return;
    const {data} = await last.write;
    if (data?.[0]?.id) {
      const {error} = await supabase.from('Watchlist').delete().eq('user_id',userId).eq('id',data[0].id);
      if (error) setSaveStatus({message:'Card restored. Remove the save in Profile.'});
    }
  }

  return (
    <main className="swipe-home relative isolate mx-auto grid max-w-[1800px]">
      <div className="cine-ambient" aria-hidden="true" style={{backgroundImage:heroMovies[0]?.backdrop_path ? 'url(https://image.tmdb.org/t/p/w300'+heroMovies[0].backdrop_path+')' : 'none'}} />
      {editing && <Filters filters={filters} close={()=>setEditing(false)} apply={setFilters} resetTaste={()=>{setHistory([]);setLast(null);seen.current=new Set(ratings.map(m=>m.id));setPage(1);setHeroMovies([]);}} />}
      {syncError && <button className="fixed z-50 top-16 left-4 cine-pill" onClick={()=>setSyncError(false)}>Match sync unavailable · Dismiss</button>}
      {saveStatus && (
        <div role="status" className="pointer-events-none fixed top-32 left-1/2 -translate-x-1/2 z-50 w-max max-w-[90vw] px-5 py-2 rounded-full bg-surface-container-high font-bold text-sm shadow-lg">
          {saveStatus.message}
        </div>
      )}
      <section aria-label="Swipe movies" className="swipe-main">
        <div className="swipe-main-inner">
          <div className="swipe-tools">
            <h1>For you</h1>
            <div className="swipe-toolbar-actions">
              <button className="swipe-tool-icon" aria-label="Undo last swipe" title="Undo last swipe" disabled={!last} onClick={undo}><span className="material-symbols-outlined" aria-hidden="true">undo</span></button>
              <button className="swipe-tool-icon" aria-label="Filter movies" title="Filter movies" onClick={()=>setEditing(true)}><span className="material-symbols-outlined" aria-hidden="true">filter_list</span>{Object.values(filters).filter(Boolean).length > 0 && <span className="swipe-filter-count">{Object.values(filters).filter(Boolean).length}</span>}</button>
              <button className="swipe-tool-match" aria-label="Movie Match" onClick={()=>navigate('/match')}>Match</button>
              <VibeCheck />
            </div>
          </div>
          <div className="swipe-stage relative isolate">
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
      <aside className="swipe-rail">
        {heroMovies.length > 1 && <section>
          <h2><Layers size={19} />Up next</h2>
          <div className="swipe-next">
            {heroMovies.slice(1,4).map(movie =>
              <Link key={movie.id} to={'/movie/'+movie.id} title={movie.title}>
                <img alt="" decoding="async" src={'https://image.tmdb.org/t/p/w185'+movie.poster_path} />
                <span>{movie.title}</span>
              </Link>)}
          </div>
        </section>}
        <section>
          <h2><Bookmark size={19} />Your library</h2>
          {[
            [<Bookmark key='Bookmark' size={18} />, 'Watchlist', '/profile'],
            [<Clapperboard key='Clapperboard' size={18} />, 'CineSnaps', '/cinesnaps'],
            [<Drama key='Drama' size={18} />, 'Saved actors', '/profile', { tab:'actors' }],
            [<Settings2 key='Settings2' size={18} />, 'Settings', '/profile', { settings:true }],
          ].map(([icon, label, path, state]) =>
            <Link className="swipe-shortcut" key={label} to={path} state={state}>
              {icon}{label}<ChevronRight size={16} />
            </Link>)}
        </section>
      </aside>
    </main>
  );
}
