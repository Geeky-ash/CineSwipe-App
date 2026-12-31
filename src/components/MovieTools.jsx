import { useEffect, useRef, useState } from 'react';
import { defaults, providerGroups, readSetting, remember } from '../lib/discovery';
import { GENRE_MAP, fetchMovieTrailer } from '../services/tmdb';
import { watchProviders } from '../services/catalogue';
import { loadTitleIds, watchLink } from '../lib/watchLinks';

function Sheet({ title, close, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog className="cine-dialog" ref={dialog} aria-label={title} onCancel={close}>
    <div className="flex items-center justify-between gap-3 mb-5">
      <h2 className="font-headline text-xl font-bold">{title}</h2>
      <button className="cine-pill" aria-label="Close" onClick={close}>✕</button>
    </div>
    {children}
  </dialog>;
}

export function Filters({ filters, apply, close, resetTaste }) {
  const [cleared, setCleared] = useState(false);
  const fields = [
    ['language', 'Language', {en:'English',hi:'Hindi',mr:'Marathi',ta:'Tamil',te:'Telugu',ml:'Malayalam',kn:'Kannada',bn:'Bengali',pa:'Punjabi',ja:'Japanese',ko:'Korean',es:'Spanish',fr:'French',de:'German',zh:'Chinese'}],
    ['genre', 'Genre', GENRE_MAP],
    ['rating', 'Minimum rating', {5:'5+',6:'6+',7:'7+',8:'8+',9:'9+'}],
    ['runtime', 'Maximum minutes', {90:'90 min',105:'105 min',120:'2 hours',150:'2½ hours',180:'3 hours'}],
  ];
  return <Sheet title="Filter movies" close={close}>
    <form className="grid grid-cols-2 gap-4" onSubmit={event => {
      event.preventDefault();
      apply(Object.fromEntries(new FormData(event.currentTarget)));
      close();
    }}>
      {fields.map(([name,label,options]) => <label key={name}>{label}
        <select className="cine-input" name={name} defaultValue={filters[name]}>
          <option value="">Any</option>
          {Object.entries(options).map(([id,text]) => <option value={id} key={id}>{text}</option>)}
        </select>
      </label>)}
      <label className="col-span-2">Release year
        <input className="cine-input" type="number" name="year" min="1888" max={new Date().getFullYear()+5} placeholder="Any" defaultValue={filters.year}/>
      </label>
      <div className="col-span-2 text-sm text-on-surface-variant">A specific genre overrides your mood. Likes and skips shape recommendations on this device.</div>
      <button type="button" className="col-span-2 text-primary text-left" onClick={() => {resetTaste(); setCleared(true);}}>{cleared ? 'Preferences cleared' : 'Reset recommendations'}</button>
      <button type="button" className="cine-pill" onClick={() => {apply(defaults); close();}}>Clear filters</button>
      <button className="cine-pill primary">Apply filters</button>
    </form>
  </Sheet>;
}

export function Trailer({ movie, close }) {
  const [video, setVideo] = useState(undefined);
  useEffect(() => {
    let active = true;
    fetchMovieTrailer(movie.id).catch(() => null).then(key => {
      if (active) setVideo(/^[\w-]{11}$/.test(key || '') ? key : null);
    });
    return () => { active = false; };
  }, [movie.id]);
  return <Sheet title={movie.title} close={close}>
    {video ? <iframe className="aspect-video w-full rounded-xl" src={'https://www.youtube-nocookie.com/embed/' + video + '?autoplay=1'} title={movie.title + ' trailer'} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
      : <p role="status">{video === undefined ? 'Finding the trailer…' : 'No trailer available right now.'}</p>}
    {video && <a className="inline-block mt-4 text-primary" target="_blank" rel="noreferrer" href={'https://youtu.be/'+video}>Open on YouTube ↗</a>}
  </Sheet>;
}

export function MovieTools({ movie }) {
  const [play, setPlay] = useState(false);
  const [region, setRegion] = useState(() => readSetting('cine.region','IN'));
  const [data, setData] = useState();
  const [ids, setIds] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    loadTitleIds(movie,controller.signal).then(next=>{
      if (!controller.signal.aborted) setIds(next);
    }).catch(()=>{ /* Provider searches still work without title IDs. */ });
    return () => controller.abort();
  }, [movie]);
  useEffect(() => {
    const controller = new AbortController();
    watchProviders(movie.id, controller.signal).then(setData).catch(() => {
      if (!controller.signal.aborted) setData(null);
    });
    return () => controller.abort();
  }, [movie.id]);
  const groups = data && providerGroups(data,region);
  return <section className="cine-panel my-6">
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="mr-auto text-xl font-bold">Where to watch</h2>
      <select aria-label="Streaming country" value={region} className="cine-pill" onChange={e=>{setRegion(e.target.value);remember('cine.region',e.target.value);}}>
        {Object.entries({IN:'India',US:'USA',GB:'UK',CA:'Canada',AU:'Australia',DE:'Germany',FR:'France',JP:'Japan',AE:'UAE',BR:'Brazil',SG:'Singapore',NZ:'New Zealand'}).map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select>
      <button className="cine-pill primary" onClick={()=>setPlay(true)}>▶ Trailer</button>
    </div>
    {groups?.length ? groups.map(({label,services})=><div className="mt-4" key={label}>
      <h3 className="text-sm text-on-surface-variant mb-2">{label}</h3>
      <div className="flex flex-wrap gap-2">{services.map(service=>{
        const target = watchLink(service,movie,region,ids);
        const content = <>
          {service.logo_path && <img className="w-6 h-6 rounded-md" loading="lazy" src={'https://image.tmdb.org/t/p/w92'+service.logo_path} alt="" />}
          {service.provider_name}
        </>;
        if (!target) return <span key={service.provider_id} className="inline-flex items-center gap-2 text-sm">{content}</span>;
        return <a key={service.provider_id} href={target.url} target="_blank" rel="noopener noreferrer" className="cine-pill">
          {content}<small className="text-primary">{target.action} ↗</small>
        </a>;
      })}</div>
    </div>) : <p className="mt-3 text-sm" role="status">{data === undefined ? 'Checking availability…' : data === null ? 'Availability is temporarily unavailable.' : 'No providers listed for this country.'}</p>}
    <p className="mt-4 text-xs text-on-surface-variant">Availability by <a className="underline" href="https://www.justwatch.com/">JustWatch</a> via TMDB</p>
    {play && <Trailer movie={movie} close={()=>setPlay(false)}/>}
  </section>;
}
