import {useCallback,useState} from 'react';
import {Link,useNavigate,useParams} from 'react-router-dom';
import {useAuth} from '../contexts/useAuth';
import {supabase} from '../lib/supabase';
import {result,useCommunity,explain} from '../lib/community';
import {matchId} from '../lib/match';
import {fetchTrendingMovies} from '../services/tmdb';
import {filmInfo} from '../services/catalogue';
import {Notice,Share} from '../components/CommunityUI';

const night=(action,args={})=>result(supabase.rpc('cine_night',{action,...args}));
function Ballot({id}){

  const navigate=useNavigate();
  const query=useCommunity(useCallback(()=>night('read',{room:id}),[id]),5000);
  const {data,busy,run}=query;
  const ids=data?.options?.map(o=>o.film).sort().join(',');
  const catalogue=useCommunity(useCallback(async()=>{
    if(!ids) return {};
    return Object.fromEntries(await Promise.all(ids.split(',').map(async key=>[key,await filmInfo(key)])));
  },[ids]));
  if(!data||query.error) return <Notice query={query}/>;
  if(!data.options) return <button className="cine-pill primary" disabled={busy} onClick={()=>run(()=>night('join',{room:id}))}>Join the vote</button>;
  return <section className="space-y-4">
    <p>{data.members} joined · One vote each. Change yours until the room closes. Anyone with the link can join for 24 hours.</p>
    <Share path={'/night/'+id}/><Notice query={catalogue}/>
    {data.options.map(o=>{
      const movie=catalogue.data?.[o.film];
      return <article key={o.film} className="cine-panel flex gap-3 items-center">
        {movie?.poster_path&&<img className="w-12 rounded-lg" src={'https://image.tmdb.org/t/p/w185'+movie.poster_path} alt=""/>}
        <Link className="flex-1 font-bold" to={'/movie/'+o.film}>{movie?.title||'Movie '+o.film}<br/><small>{o.total} votes</small></Link>
        <button disabled={busy} aria-pressed={o.mine} className={'cine-pill '+(o.mine?'primary':'')} onClick={()=>run(()=>night('vote',{room:id,choice:o.film}))}>{o.mine?'Voted':'Vote'}</button>
      </article>;
    })}
    {data.host&&<button className="cine-pill" onClick={async()=>{if(confirm('End voting and delete this room?')&&await run(()=>night('end',{room:id}))) navigate('/match');}}>End night</button>}
  </section>;
}
export default function Night(){
  const {session}=useAuth();
  const {id}=useParams();
  const navigate=useNavigate();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function create(){
    setBusy(true);
    try{
      const films=(await fetchTrendingMovies()).filter(m=>m.poster_path&&!m.adult).slice(0,6).map(m=>m.id);
      navigate('/night/'+await night('create',{films}));
    }catch(e){setError(explain(e));}finally{setBusy(false);}
  }
  return <main className="cine-studio"><Link to="/match">← Movie Match</Link><h1>Group movie night</h1>
    {id&&!matchId(id)?'Invalid invitation':!session?<Link className="cine-pill" to={id?'/login?night='+id:'/login'}>Sign in to vote</Link>:id?<Ballot key={id+session.user.id} id={id}/>:
    <><p className="mb-5">Invite up to 19 friends to pick a winner from six trending films.</p><button disabled={busy} className="cine-pill primary" onClick={create}>Create a poll</button><p role="alert">{error}</p></>}
  </main>;
}
