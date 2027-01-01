import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {GENRE_MAP} from '../services/tmdb';
import {watchProviders} from '../services/catalogue';
import {summary} from '../lib/tasteJournal';
import {readSetting,remember,providerGroups} from '../lib/discovery';
import {supabase} from '../lib/supabase';

function Streaming({uid,movies}){
  const region=readSetting('cine.region','IN');
  const key='offers.'+uid+'.'+region;
  const [enabled,set]=useState(()=>readSetting('ott.'+uid,false));
  const [news,show]=useState([]);
  const [failed,warn]=useState(false);
  useEffect(()=>{
    if(!enabled||!movies?.length||!navigator.onLine)return;
    const controller=new AbortController();
    async function check(){
      const saved=readSetting(key,{});
      const updates=[];
      const batch=[...movies].sort((a,b)=>(saved[a.movie_id]?.at||0)-(saved[b.movie_id]?.at||0)).slice(0,10);
      for(const row of batch){
        if(controller.signal.aborted)return;
        const id=row.movie_id;
        const old=saved[id];
        if(old&&Date.now()-old.at<6*3600000)continue;
        try{
          const data=await watchProviders(id,controller.signal);
          if(controller.signal.aborted)return;
          const providers=providerGroups(data,region).find(g=>g.label==='Subscription')?.services.map(s=>s.provider_name)||[];
          const added=providers.filter(name=>!old?.providers.includes(name));
          if(added.length)updates.push({id,title:row.title,added});
          saved[id]={providers,at:Date.now()};
          remember(key,saved);
        }catch{if(!controller.signal.aborted)warn(true);}
      }
      if(!controller.signal.aborted)show(updates);
    }
    check();
    return ()=>controller.abort();
  },[enabled,key,movies,region]);
  return <><label><input type="checkbox" checked={enabled} onChange={e=>{
    set(e.target.checked);remember('ott.'+uid,e.target.checked);
    if(!e.target.checked){localStorage.removeItem(key);show([]);}
  }}/>Streaming alerts in {region}</label>
    {enabled&&<><p>Checks up to ten watchlist titles per Profile visit. Availability via JustWatch.</p>
    {failed&&<p>Some providers could not be checked.</p>}
    <div role="status">{news.map(n=><Link className="block text-primary" key={n.id} to={'/movie/'+n.id}>{n.title} · {n.added.join(', ')}</Link>)}</div></>}
  </>;
}

export default function Passport({uid,movies}){
  const [period,choose]=useState('All');
  const [date]=useState(()=>new Date());
  const [offline,cache]=useState(()=>readSetting('cache.'+uid,false));
  const [error,setError]=useState('');
  const key='cine.preferences.'+uid;
  const [history]=useState(()=>readSetting(key,[]));
  const [ratings]=useState(()=>readSetting('journal.'+uid,[]));
  const year=date.getFullYear(),month=date.getMonth();
  const start=period==='All'?0:new Date(year,period==='Month'?month:0,1).getTime();
  const {liked,rated,stamps,genres}=summary(history,ratings,start);
  const names=new Intl.DisplayNames(['en'],{type:'region'});
  const [focus,select]=useState(null);
  function clear(){
    for(const k of [key,key+'.deck','journal.'+uid,'cache.'+uid,'offline.'+uid,'ott.'+uid,...Object.keys(localStorage).filter(k=>k.startsWith('offers.'+uid+'.'))])localStorage.removeItem(k);
  }
  async function erase(){
    if(prompt('Delete your account, library and posts permanently? Type DELETE to confirm.')!=='DELETE')return;
    const {error}=await supabase.rpc('cine_delete_self',{confirmation:'DELETE'});
    if(error){setError('Could not delete the account. Sign in again and retry within five minutes.');return;}
    clear();
    await supabase.auth.signOut({scope:'local'});
    location.replace('/');
  }
  return <><details className="cine-pass cine-panel">
    <summary>Taste DNA · Wrapped · Cinema Passport</summary>
    <article>
      <div className="flex flex-wrap gap-2 mb-4">{['Month','Year','All'].map(p=><button key={p} aria-pressed={p===period} className={'cine-pill '+(p===period?'primary':'')} onClick={()=>{choose(p);select(null);}}>{p}</button>)}</div>
      <small>{period==='Month'?date.toLocaleDateString('en',{month:'long',year:'numeric'}):period==='Year'?year:'All time'} · ON THIS DEVICE</small>
      <h2>{liked.length} likes · {rated.length} films rated</h2>
      <p>Based on your last 2,000 swipes and new ratings here. Rate a film after watching to collect its countries.</p>
      {genres.slice(0,6).map(([id,titles])=><button className="block text-left w-full my-3" key={id} onClick={()=>select(focus===id?null:id)}>
        {GENRE_MAP[id]||'Other'} · {titles.length}<meter className="block" min="0" max={genres[0][1].length} value={titles.length}/>
        {focus===id&&<span className="text-primary">{titles.join(' · ')}</span>}</button>)}
      <h2 className="mt-4">Cinema Passport · {stamps.length}</h2>
      <p>{stamps.map(c=>names.of(c)).join(' · ')}</p>
      <div className="text-primary">{[liked.length>=10&&'Film hunter',rated.length>=5&&'Critic',stamps.length>=3&&'World traveller'].filter(Boolean).join(' · ')}</div>
      <Link to="/play" className="cine-pill mt-4">Compare tastes with a friend</Link>
    </article>
  </details>
  <details className="cine-pass cine-panel"><summary>Alerts, offline library &amp; privacy</summary>
    <Streaming uid={uid} movies={movies}/>
    <label><input type="checkbox" defaultChecked={readSetting('messages.'+uid,true)} onChange={e=>remember('messages.'+uid,e.target.checked)}/>Message alerts in CineSwipe</label>
    {'Notification' in window&&navigator.serviceWorker&&<label><input type="checkbox" defaultChecked={readSetting('notify.'+uid,false)} onChange={async e=>{
      const box=e.target;
      const allowed=box.checked&&(await Notification.requestPermission())==='granted';
      box.checked=allowed;remember('notify.'+uid,allowed);
    }}/>Desktop notifications while open</label>}
    <label><input type="checkbox" disabled={!movies} checked={offline} onChange={e=>{
      const on=e.target.checked;cache(on);remember('cache.'+uid,on);
      if(on)remember('offline.'+uid,movies);else localStorage.removeItem('offline.'+uid);
    }}/>Keep this watchlist offline until sign-out</label>
    <button className="cine-pill mr-2" onClick={()=>{if(confirm('Clear local taste, deck, streaming history and offline copy?')){clear();location.reload();}}}>Clear local history</button>
    <button className="cine-pill text-error" onClick={erase}>Delete account</button>
    <p role="alert">{error}</p>
  </details>{!navigator.onLine&&offline&&<p role="status">Offline · Last saved watchlist</p>}</>;
}
