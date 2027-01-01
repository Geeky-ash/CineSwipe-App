import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, ChevronDown, Clapperboard, Flame, Globe2, Heart,
  MessagesSquare, Search, Sparkles, Star, Tickets, X } from 'lucide-react';
import { countries, readSetting, remember, streamingShelves } from '../lib/discovery';
import { catalogueList } from '../services/catalogue';
import { getGenreLabel, searchMovies } from '../services/tmdb';
import './Discover.css';

const images = 'https://image.tmdb.org/t/p/';
const genres = { All: '', Action: 28, Comedy: 35, Drama: 18, 'Sci-Fi': 878, Thriller: 53,
  Horror: 27, Romance: 10749, Animation: 16, Cyberpunk: '878,28', 'Neo-Noir': '80,9648',
  Mumblecore: '18,10749', Surrealism: '14,9648' };

// Each collection loads independently. Keep requests for offscreen rows out of the initial load.
function useList(path, params, lazy = false) {
  const ref = useRef(null);
  const [result, setResult] = useState(null);
  const [attempt, retry] = useState(0);
  const key = JSON.stringify([path, params, attempt]);
  useEffect(() => {
    const [endpoint, filters] = JSON.parse(key);
    const controller = new AbortController();
    const { signal } = controller;
    let timer, observer;
    async function load() {
      observer?.disconnect();
      try {
        const items = endpoint === 'search' ? await searchMovies(filters.query, signal)
          : await catalogueList(endpoint, filters, signal);
        if (!signal.aborted) setResult({ key, items });
      } catch {
        if (!signal.aborted) setResult({ key, error: true });
      }
    }
    if (endpoint === 'search') timer = setTimeout(load, 320);
    else if (lazy && ref.current && window.IntersectionObserver) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) load();
      }, { rootMargin: '600px' });
      observer.observe(ref.current);
    } else load();
    return () => { controller.abort(); clearTimeout(timer); observer?.disconnect(); };
  }, [key, lazy]);
  return { ref, retry: () => retry(n => n + 1), ...(result?.key === key ? result : {}) };
}

function Failure({ retry }) {
  return <p role="alert" className="d-note">Couldn’t load this list. <button onClick={retry}>Try again</button></p>;
}

function Cover({ movie, small }) {
  const [missing, setMissing] = useState(false);
  return <span className="d-cover">{movie.poster_path && !missing
    ? <img src={images + (small ? 'w154' : 'w342') + movie.poster_path} alt="" loading="lazy"
        decoding="async" onError={() => setMissing(true)} />
    : <Clapperboard aria-hidden="true" />}</span>;
}

function Caption({ movie }) {
  return <span className="d-caption">
    <strong title={movie.title}>{movie.title}</strong>
    <span>{[movie.release_date?.slice(0, 4), getGenreLabel(movie.genre_ids)].filter(Boolean).join(' · ')}</span>
  </span>;
}

function Shelf({ title, icon, logo, path = 'discover/movie', params, lazy, results }) {
  const Icon = icon || Clapperboard;
  const { ref, items, error, retry } = useList(path, params, lazy);
  const [expanded, setExpanded] = useState(false);
  const movies = items?.filter(m => m.id && m.title && !m.adult && (results || m.poster_path));
  if (!results && movies?.length === 0) return null;
  return <section ref={ref} className="d-shelf">
    <div className="d-head">
      <h2>{logo ? <img src={images+'w92'+logo} alt="" /> : <Icon aria-hidden="true" />}{title}</h2>
      {!results && movies?.length > 5 && <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Show less' : 'See all'} <ChevronDown size={16} /></button>}
    </div>
    {error ? <Failure retry={retry} /> : movies?.length === 0 ?
      <p role="status" className="d-note">No movies found. Try another title or name.</p> :
      <div className={'d-grid' + (expanded || results ? '' : ' d-strip')} aria-busy={!movies}>
        {movies ? movies.slice(0, expanded || results ? undefined : 5).map(movie =>
          <Link key={movie.id} to={'/movie/'+movie.id}>
            <Cover movie={movie} /><Caption movie={movie} />
          </Link>) : Array.from({ length: 5 }, (_, i) => <div key={i} className="cine-skeleton d-cover" />)}
      </div>}
  </section>;
}

function Streaming({ region }) {
  const { ref, items, error, retry } = useList('watch/providers/movie', { watch_region: region }, true);
  const shelves = streamingShelves(items || [], region);
  return <div ref={ref} className="d-stream">
    {error ? <Failure retry={retry} /> : shelves.map(shelf =>
      <Shelf key={shelf.params.with_watch_providers} {...shelf} lazy />)}
    <p className="d-note">Streaming in {countries[region]} · Availability by <a href="https://www.justwatch.com/" target="_blank" rel="noreferrer">JustWatch</a> via TMDB</p>
  </div>;
}

function Charts() {
  const [period, setPeriod] = useState('week');
  const { items, error, retry } = useList('trending/movie/'+period, {});
  return <section className="d-charts">
    <div className="d-head">
      <h2><Flame aria-hidden="true" />Trending</h2>
      <label className="d-select">
        <select aria-label="Trending period" value={period} onChange={e => setPeriod(e.target.value)}>
          <option value="week">This week</option><option value="day">Today</option>
        </select><ChevronDown size={15} />
      </label>
    </div>
    {error ? <Failure retry={retry} /> : !items ? <div className="cine-skeleton h-64" /> :
      <ol className="cine-panel">{items.filter(m => !m.adult).slice(0, 5).map((movie, index) =>
        <li key={movie.id}><Link to={'/movie/'+movie.id}>
          <b>{String(index + 1).padStart(2, '0')}</b><Cover movie={movie} small />
          <div><Caption movie={movie} />
            {movie.vote_count > 0 && Number.isFinite(movie.vote_average) &&
              <small title={movie.vote_count+' TMDB votes'}><Star size={13} fill="currentColor" />{movie.vote_average.toFixed(1)}/10 · TMDB</small>}
          </div>
        </Link></li>)}</ol>}
  </section>;
}

function Featured() {
  return <aside className="d-side">
    <section>
      <div className="d-head"><h2><Sparkles aria-hidden="true" />Featured</h2></div>
      <div className="d-promos">
        <Link to="/match"><i aria-hidden="true"><Heart /></i><span>Movie Match</span>
          <strong>Pick a film together <ArrowUpRight /></strong></Link>
        <Link to="/clubs"><i aria-hidden="true"><MessagesSquare /></i><span>Film Clubs</span>
          <strong>Join the discussion <ArrowUpRight /></strong></Link>
      </div>
    </section>
    <Charts />
  </aside>;
}

export default function Discover() {
  const [region, setRegion] = useState(() => {
    const saved = readSetting('cine.region', 'IN');
    return Object.hasOwn(countries, saved) ? saved : 'IN';
  });
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('All');
  const term = query.trim();
  return <main className="discover">
    <div className="d-wrap">
      <header>
        <h1>Discover</h1>
        <div className="d-search">
          <Search size={19} />
          <input aria-label="Search films, directors or actors" placeholder="Search films, directors, actors…"
            value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setQuery(''); }} />
          {query && <button aria-label="Clear search" onClick={() => setQuery('')}><X size={18} /></button>}
        </div>
        <label className="d-select"><Globe2 size={17} />
          <select aria-label="Streaming country" value={region} onChange={e => {
            setRegion(e.target.value); remember('cine.region', e.target.value);
          }}>{Object.entries(countries).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
          <ChevronDown size={15} />
        </label>
      </header>
      <Link className="cine-stage" to="/play"><span><small>AFTER HOURS</small><strong>Blind pick, roulette &amp; daily clues</strong></span><b>Play &rarr;</b></Link>
      <div className="d-genres"  role="group" aria-label="Genres and styles">
        {Object.keys(genres).map(name => <button key={name} className={genre === name && term.length < 2 ? 'cine-pill primary' : 'cine-pill'} aria-pressed={genre === name && term.length < 2}
          onClick={() => { setGenre(name); setQuery(''); }}>{name}</button>)}
      </div>
      {term.length >= 2 ? <Shelf key="search" results title="Search results" icon={Search} path="search" params={{ query: term }} />
        : genre !== 'All' ? <Shelf key={genre} results title={genre} params={{ with_genres: genres[genre], 'vote_count.gte': 100, include_adult: false }} />
        : <div className="d-layout">
          <div className="d-lead">
            <Shelf title="In cinemas" icon={Tickets} path="movie/now_playing" params={{ region }} />
            <Shelf title="Coming soon" icon={CalendarDays} path="movie/upcoming" params={{ region }} />
          </div>
          <Featured />
          <div className="d-more">
            <Shelf title="Audience favourites" icon={Heart} path="movie/top_rated" lazy />
            <Streaming key={region} region={region} />
            <Shelf title="Spotlight · Wong Kar-wai" params={{ with_crew: 12453, sort_by: 'popularity.desc' }} lazy />
          </div>
        </div>}
    </div>
  </main>;
}
