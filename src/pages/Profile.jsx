import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Bookmark, Download, Drama, Film, Grid2X2, List, LockKeyhole,
  Pencil, Search, Settings, Share2, Shuffle, Star, Trash2, Users, X } from 'lucide-react';
import Passport from '../components/Passport';
import { Publishing } from '../components/Publishing';
import ProfileSettings from '../components/ProfileSettings';
import { Notice } from '../components/CommunityUI';
import { useAuth } from '../contexts/useAuth';
import { supabase } from '../lib/supabase';
import { result, useCommunity } from '../lib/community';
import { readSetting, remember } from '../lib/discovery';
import { libraryExport, libraryItems } from '../lib/library';
import { memberScore } from '../lib/ratings';
import { catalogueList } from '../services/catalogue';
import './Profile.css';

const base = 'https://image.tmdb.org/t/p/w342';
const tabs = { movies:'Watchlist', actors:'Actors', reviews:'Ratings', sharing:'Sharing' };

function useRows(table, field, id) {
  return useCommunity(useCallback(async () => {
    const rows = [];
    if(table==='Watchlist'&&!navigator.onLine){
      const cached=readSetting('offline.'+id,null);
      if(cached) return cached;
    }
    const key = table === 'SavedActors' ? 'actor_id' : 'movie_id';
    // Fetch every page so the counts and export also work for large libraries.
    while (true) {
      const batch = await result(supabase.from(table).select('*').eq(field,id)
        .order('created_at',{ascending:false}).order(key).range(rows.length, rows.length + 499));
      rows.push(...batch);
      if (batch.length < 500) {
        if(table==='Watchlist'&&readSetting('cache.'+id,false))remember('offline.'+id,rows);
        return rows;
      }
    }
  }, [table,field,id]));
}

function downloadLibrary(data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'CineSwipe-library.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Popup({title, close, children}) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  },[]);
  return <dialog ref={ref} className="cine-dialog" aria-label={title} onCancel={close}>
    <div className="flex items-center justify-between gap-3 mb-5">
      <h2 className="text-xl font-bold">{title}</h2>
      <button className="cine-tool" aria-label="Close" onClick={close}><X size={18}/></button>
    </div>
    {children}
  </dialog>;
}

function ActorFilms({actor, close}) {
  const films = useCommunity(useCallback(() => catalogueList('discover/movie', {
    with_cast: actor.actor_id, sort_by: 'popularity.desc', include_adult:false,
  }),[actor.actor_id]));
  return <Popup title={'Films with '+actor.name} close={close}>
    <Notice query={films}/>
    {films.data?.length === 0 && <p>No films found for this actor.</p>}
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      {films.data?.map(m => <Link key={m.id} to={'/movie/'+m.id} className="text-sm font-bold hover:text-primary">
        <Artwork path={m.poster_path}/>{m.title}
      </Link>)}
    </div>
  </Popup>;
}

function Artwork({path}) {
  const [failed,setFailed] = useState(false);
  return <span className="library-art">{path && !failed ?
    <img src={base+path} loading="lazy" decoding="async" alt="" onError={()=>setFailed(true)}/> : <Film/>}</span>;
}

export default function Profile() {
  const {session,signOut} = useAuth();
  return session && <Library key={session.user.id} session={session} signOut={signOut}/>;
}

function Library({session,signOut}) {
  const {user} = session;
  const meta = user.user_metadata || {};
  const navigate = useNavigate();
  const {state} = useLocation();
  const tab = Object.hasOwn(tabs,state?.tab) ? state.tab : 'movies';
  const movies = useRows('Watchlist','user_id',user.id);
  const actors = useRows('SavedActors','user_id',user.id);
  const reviews = useRows('cine_reviews','author',user.id);
  const queries = {movies,actors,reviews};
  const query = queries[tab] || movies;
  const [search,setSearch] = useState('');
  const [order,setOrder] = useState('newest');
  const [list,setList] = useState(()=>readSetting('cine.library.list',false));
  const [actor,setActor] = useState(null);
  const [remove,setRemove] = useState(null);
  const [failure,setFailure] = useState('');
  const items = libraryItems(query.data || [],search,order);
  const mean = reviews.data?.length ? (reviews.data.reduce((sum,row)=>sum+memberScore(row),0)/reviews.data.length).toFixed(1) : null;
  const name = meta.full_name || meta.username || 'My profile';
  const since = new Date(user.created_at).toLocaleDateString('en',{month:'short',year:'numeric'});
  const ready = Object.values(queries).every(q => q.data && !q.busy && !q.error);
  function settings(value) {
    navigate('/profile',{replace:true,state:{tab,settings:value}});
  }
  function selectTab(next) {
    setOrder('newest');
    setSearch('');
    navigate('/profile',{replace:true,state:{tab:next}});
  }
  async function confirmRemove() {
    const person = tab === 'actors';
    const field = person ? 'actor_id' : 'movie_id';
    const ok = await query.run(()=>result(supabase.from(person?'SavedActors':'Watchlist').delete()
      .eq('user_id',user.id).eq(field,remove[field]).select(field).single()));
    if (ok) setRemove(null);
    else setFailure('Could not remove this item. Close and refresh your library.');
  }

  return <main className="library">
    <header className="library-banner">
      <div className="library-identity">
        <div className="library-avatar">{meta.avatar_url ? <img src={meta.avatar_url} alt=""/> : name.slice(0,1)}</div>
        <div className="min-w-0">
          <p className="library-kicker"><LockKeyhole size={13}/> Private library</p>
          <h1>{name}</h1>
          <p className="text-sm text-on-surface-variant">{meta.username && '@'+meta.username+' · '}Member since {since}</p>
          {meta.bio && <p className="mt-2 text-sm max-w-xl">{meta.bio}</p>}
        </div>
      </div>
      <div className="library-buttons">
        <button className="cine-pill" onClick={()=>settings('edit')}><Pencil size={15}/>Edit profile</button>
        <button className="cine-tool" aria-label="Settings" title="Settings" onClick={()=>settings(true)}><Settings size={18}/></button>
        <button className="cine-tool" aria-label="Download library as JSON" title="Download library as JSON" disabled={!ready}
          onClick={()=>downloadLibrary(libraryExport(movies.data,actors.data,reviews.data))}><Download size={18}/></button>
      </div>
      <div className="library-ticket" aria-hidden="true">
        <span><img src="/brand-mark.png" width="24" height="24" alt="" className="rounded-md"/> CineSwipe</span><strong>ADMIT ONE</strong>
        <div><b>MEMBER</b><i/></div>
      </div>
    </header>

    <Passport uid={user.id} movies={movies.data} />
    <div className="library-layout">
      <div className="min-w-0">
        <nav className="library-tabs" aria-label="Profile sections">
          {Object.entries(tabs).map(([id,label])=><button key={id} aria-pressed={tab===id} onClick={()=>selectTab(id)}>
            {label}{queries[id]?.data && <small>{queries[id].data.length}</small>}
          </button>)}
        </nav>
        {tab === 'sharing' ? <>
          <Notice query={movies}/>
          <Publishing movies={movies.data || []} user={user} onDelete={reviews.refresh}/>
        </> : <>
          <div className="library-bar">
            <label><Search size={17}/><input value={search} type="search" aria-label={'Search '+tabs[tab]}
              placeholder={tab==='reviews'?'Search films or reviews':'Search '+tabs[tab].toLowerCase()} onChange={e=>setSearch(e.target.value)}/></label>
            <select aria-label="Sort library" value={order} onChange={e=>setOrder(e.target.value)}>
              <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
              <option value="title">A–Z</option>{tab==='reviews' && <option value="score">Highest rated</option>}
            </select>
            {tab!=='reviews' && <button className="cine-tool" aria-label={list?'Show grid':'Show list'}
              onClick={()=>{setList(!list);remember('cine.library.list',!list);}}>{list?<Grid2X2 size={18}/>:<List size={19}/>}</button>}
          </div>
          <Notice query={query}/>
          {query.data && !items.length && <section className="library-empty">
            {search.trim() ? <><Search/><h2>No matches</h2><button className="cine-pill" onClick={()=>setSearch('')}>Clear search</button></> :
              <><Film/><h2>{tab==='movies'?'Your watchlist is ready':tab==='actors'?'Save your favourite actors':'Rate your first film'}</h2>
              <p>{tab==='movies'?'Swipe right on a film to save it here.':tab==='actors'?'Tap the heart beside a cast member on a movie page.':'Open a film to leave a rating or write a public review.'}</p>
              <Link className="cine-pill primary" to={tab==='movies'?'/':'/discover'}>{tab==='movies'?'Start swiping':'Discover films'}<ArrowUpRight size={16}/></Link></>}
          </section>}
          {tab==='reviews' ? <div className="grid gap-3">{items.map(row=>
            <Link className="cine-panel" key={row.movie_id} to={'/movie/'+row.movie_id}>
              <div className="flex gap-4 justify-between"><strong>{row.title}</strong><b className="text-primary">{memberScore(row)}/10</b></div>
              {row.body && <p className="my-2 line-clamp-3">{row.body}</p>}
              <small className="text-on-surface-variant">Public · View or edit on movie page ↗</small>
            </Link>)}</div> :
            <div className={list?'library-list':'library-grid'}>{items.map(row=>{
              const label = row.title || row.name;
              const content = <><Artwork path={row.poster_path || row.profile_path}/><span><strong>{label}</strong>
                {list && <small>Saved {new Date(row.created_at).toLocaleDateString()}</small>}</span></>;
              return <article key={tab+'-'+(row.movie_id || row.actor_id)}>
                {tab==='actors'?<button className="library-item" onClick={()=>setActor(row)}>{content}</button>:
                  <Link className="library-item" to={'/movie/'+row.movie_id}>{content}</Link>}
                <button className="library-remove" disabled={!navigator.onLine} aria-label={'Remove '+label} onClick={()=>{setFailure('');setRemove(row);}}><Trash2 size={16}/></button>
              </article>;
            })}</div>}
        </>}
      </div>
      <aside>
        <section className="cine-panel">
          <h2><Star/>Your ratings</h2>
          <Notice query={reviews}/>
          {reviews.data && (mean ? <>
            <p className="library-average">{mean}<small> / 10 average</small></p>
            <div className="library-chart" aria-label="Distribution of ratings">{Array.from({length:10},(_,i)=>{
              const count = reviews.data.filter(r=>memberScore(r)===i+1).length;
              return <span key={i} title={count+' rated '+(i+1)+'/10'}><i style={{height:(count/reviews.data.length)*72+'px'}}/>{i+1}</span>;
            })}</div>
          </> : <p className="text-on-surface-variant text-sm">Rate a film to see your average score and how often you give each rating.</p>)}
          <button className="cine-pill mt-4" onClick={()=>selectTab('reviews')}>My ratings <ArrowUpRight size={16}/></button>
        </section>
        {movies.data?.length > 0 && <button className="cine-pill primary" onClick={()=>{
          const pool = movies.data;
          navigate('/movie/'+pool[Math.floor(Math.random()*pool.length)].movie_id);
        }}><Shuffle size={17}/>Pick for me from my watchlist</button>}
        <button onClick={()=>selectTab('sharing')}><Share2/>Public profile & picks</button>
        <Link to="/clubs"><Users/>Film clubs</Link><Link to="/match"><Drama/>Movie Match</Link>
        <Link to="/discover"><Bookmark/>Find more films</Link>
      </aside>
    </div>
    {actor && <ActorFilms actor={actor} close={()=>setActor(null)}/>}
    {remove && <Popup title={'Remove '+(remove.name || remove.title)+'?'} close={()=>setRemove(null)}>
      <p className="mb-5">This removes the item from your private library. Public picks and reviews stay visible.</p>
      {failure && <p role="alert">{failure}</p>}
      <button className="cine-pill mr-3" disabled={query.busy} onClick={()=>setRemove(null)}>Cancel</button>
      <button className="cine-pill primary" disabled={query.busy} onClick={confirmRemove}>Remove</button>
    </Popup>}
    {state?.settings && <ProfileSettings initial={state.settings==='edit'?'edit':'main'} session={session} signOut={signOut} onClose={()=>settings(false)}/>}
  </main>;
}
