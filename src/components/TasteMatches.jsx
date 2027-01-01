import { useCallback, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Chat from './Chat';
import { Heart, RefreshCw, Sparkles, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useCommunity, result } from '../lib/community';
import { taste, votesFor } from '../services/taste';
import { Notice } from './CommunityUI';

const stages = {suggested:'For you',matched:'Matches',sent:'Sent'};
const empty = {
  suggested:'No close matches yet. Keep swiping as more people join.',
  matched:'When you both choose Connect, your match will appear here.',
  sent:'People you choose to connect with will appear here.',
};

export default function TasteMatches({uid}) {
  return <section className="cine-panel my-6" style={{background:'radial-gradient(ellipse at top right,#442039,transparent 70%),#151316'}}>
    <p className="text-primary flex items-center gap-2 uppercase tracking-widest text-xs font-bold"><Sparkles size={16}/>Movie Soulmates</p>
    <h2 className="font-bold text-2xl mt-2">Meet people who like the same films</h2>
    <p className="my-3 text-sm text-white/75">Right means like. Left means pass. We suggest people who share at least two likes and agree on 60% or more of at least three films you’ve both swiped.</p>
    {uid ? <People uid={uid}/> : <Link to="/login" className="cine-pill primary">Sign in to find people</Link>}
  </section>;
}

function People({uid}) {
  const [seed,setSeed] = useState(false);
  const [stage,setStage] = useState(()=>new URLSearchParams(location.search).get('tab')==='matched'?'matched':'suggested');
  const [leaving,setLeaving] = useState(false);
  const [request,setRequest] = useState(null);
  const query = useCommunity(useCallback(async()=>{
    await votesFor(uid).flush();
    const data = await taste(uid,'list');
    if (!data.enabled) {
      const profile = await result(supabase.from('cine_people').select('handle').eq('id',uid).maybeSingle());
      return {enabled:false,handle:profile?.handle};
    }
    return data;
  },[uid]));
  const {data,busy,run} = query;
  const {refresh} = query;
  useEffect(()=>{
    if(!data?.enabled || busy) return;
    const timer = setInterval(()=>{if(!document.hidden) refresh();},20000);
    return ()=>clearInterval(timer);
  },[data?.enabled,busy,refresh]);
  const recent = data?.cards?.find(c=>c.id===request);
  const act = (action,args) => run(()=>taste(uid,action,args));
  const notice = <Notice query={query}/>;
  if (!data) return notice;
  if (!data.enabled) return <div className="space-y-4">
    {notice}
    <p className="text-sm text-on-surface-variant">Opt in to use future movie swipes for matching. Other participants see your public handle, bio, agreement percentage and shared counts. Individual swipe records stay private. You only match if you both choose Connect.</p>
    {data.handle ? <>
      <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={seed} onChange={e=>setSeed(e.target.checked)}/>Count my current watchlist as likes once</label>
      <button className="cine-pill primary" disabled={busy} onClick={async()=>{
        if(await act('join',{positive:seed})) {setStage('suggested');setRequest(null);}
      }}>Enable matching as @{data.handle}</button>
    </> : <Link className="cine-pill primary" to="/profile" state={{tab:'sharing'}}>Create a public handle first</Link>}
  </div>;

  const cards = data.cards.filter(c=>c.stage===stage);
  const ready = data.count>=3 && data.likes>=2;
  return <>
    {notice}
    <div className="flex items-center gap-2 flex-wrap my-5">
      <Link to="/" className="cine-pill primary">Swipe films</Link>
      <span className="text-sm">{data.count} films · {data.likes} likes</span>
      <button className="cine-tool ml-auto" aria-label="Refresh matches" disabled={busy} onClick={query.refresh}><RefreshCw size={16}/></button>
    </div>
    <div className="flex gap-2 flex-wrap">
      {Object.entries(stages).map(([key,label])=><button key={key} aria-pressed={stage===key}
        onClick={()=>setStage(key)} className={'cine-tool '+(key===stage?'text-primary ring-1 ring-primary':'')}>
        {label} {data.cards.filter(c=>c.stage===key).length}
      </button>)}
    </div>
    <div className="grid gap-3 my-5" aria-live="polite">
      {recent && stage==='suggested' && recent.stage!=='suggested' &&
        <button onClick={()=>setStage(recent.stage)} className="text-left text-primary text-sm font-bold">
          {recent.stage==='matched'?'It’s a match!':'Connection sent'} @{recent.handle} ↗
        </button>}
      {!cards.length && <p className="text-on-surface-variant py-5 text-sm">{!ready && stage==='suggested' ?
        'Swipe on at least three different movies, including two you like, to start finding people.' : empty[stage]}</p>}
      {cards.map(card=><article key={card.id} className="rounded-2xl border border-white/10 bg-black/40 p-5">
        <div className="flex gap-3 items-start justify-between">
          <div className="min-w-0">
            <Link className="text-xl font-bold break-all hover:text-primary" to={'/u/'+card.handle}>@{card.handle} ↗</Link>
            <p className="break-words text-sm mt-1">{card.bio}</p>
          </div>
          <div className="text-right text-tertiary"><strong className="text-2xl">{card.score}%</strong><p className="text-xs">agreement</p></div>
        </div>
        <p className="text-sm my-4">{card.shared} shared likes · {card.total} films compared</p>
        <p className="text-sm mb-3">Agreement counts films you both liked or both passed on.</p>
        {stage==='matched' && <Chat person={card.id} refresh={refresh}/>}
        <div className="flex gap-2 flex-wrap">
          {stage==='suggested' ? <button className="cine-pill primary" disabled={busy} onClick={async()=>{
            const ok = await act('choose',{person:card.id,positive:true});
            if(ok) setRequest(card.id);
          }}><Heart size={16}/> Connect</button> :
          <Link to={'/u/'+card.handle} className="cine-pill">View profile</Link>}
          <button className="cine-pill" disabled={busy} onClick={()=>{
            if(stage!=='matched'||window.confirm('Unmatch and hide this person?')) act('choose',{person:card.id,positive:false});
          }}><X size={16}/>{stage==='matched'?'Unmatch':stage==='sent'?'Withdraw':'Pass'}</button>
        </div>
      </article>)}
    </div>
    <details className="text-sm text-on-surface-variant">
      <summary className="cursor-pointer">Matching preferences</summary>
      <p className="my-3">Restore people you passed, withdrew from or unmatched. This won’t reconnect you automatically. Leaving removes your matching votes and connections, keeping your watchlist and public profile.</p>
      <div className="flex flex-wrap gap-3">
        <button className="cine-pill" disabled={busy} onClick={()=>act('reset_passes')}>Restore passed profiles</button>
        <button className="cine-pill" onClick={()=>setLeaving(!leaving)}>{leaving?'Cancel':'Leave matching'}</button>
        {leaving && <button className="cine-pill text-error" disabled={busy} onClick={async()=>{
          if(await act('leave')) {setLeaving(false);setSeed(false);setRequest(null);}
        }}>Delete matching data</button>}
      </div>
    </details>
  </>;
}
