import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { fetchTrendingMovies } from '../services/tmdb';
import { supabase } from '../lib/supabase';
import { result, useCommunity, explain } from '../lib/community';
import { matchId, mutual, pendingFilms } from '../lib/match';
import { track } from '../lib/metrics';
import TasteMatches from '../components/TasteMatches';
import SwipeDeck from '../components/SwipeDeck';
import { Notice, Share } from '../components/CommunityUI';

function Results({films}) {
  return <div className="mt-6">
    <h2 className="font-headline font-bold text-2xl">Mutual picks · {films.length}</h2>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-4">{films.map(movie=>
      <Link to={'/movie/'+movie.id} key={movie.id}>
        <img loading="lazy" className="w-full rounded-xl aspect-[2/3] object-cover mb-2" alt="" src={'https://image.tmdb.org/t/p/w342'+movie.poster_path}/>
        <b>{movie.title}</b>
      </Link>)}</div>
  </div>;
}

function Round({queue,onSwipe,label}) {
  return <>
    <p className="my-4 flex justify-between text-sm text-on-surface-variant"><span>{label} · {queue.length} left</span><span>← Pass · Like →</span></p>
    <div className="relative isolate h-[clamp(360px,58dvh,620px)]"><SwipeDeck matching movies={queue} onSwipe={onSwipe}/></div>
  </>;
}

function LocalRound({films,reset}) {
  const [first,setFirst] = useState({});
  const [second,setSecond] = useState({});
  const [passed,setPassed] = useState(false);
  const queue = pendingFilms(films,passed?second:first);
  const picks = mutual(films,first,second);
  if (!queue.length && !passed) return <div className="cine-panel my-6">
    <h2 className="font-bold text-xl">Pass the phone to player two</h2>
    <p className="my-4">Your choices are hidden. Only mutual likes will appear at the end.</p>
    <button className="cine-pill primary" onClick={()=>setPassed(true)}>Start second round</button>
  </div>;
  if (!queue.length) return <>
    <Results films={picks}/>
    {!picks.length && <p className="mb-4">No matches this time. Try another round.</p>}
    <button className="cine-pill mt-4" onClick={reset}>Play again</button>
  </>;
  return <Round key={String(passed)} label={passed?'Player two':'Player one'} queue={queue}
    onSwipe={(movie,direction)=>(passed?setSecond:setFirst)(v=>({...v,[movie.id]:direction===1}))}/>;
}

function OnlineRound({room,uid,films}) {
  const navigate = useNavigate();
  const [local,setLocal] = useState({});
  const [failed,setFailed] = useState([]);
  const [pending,setPending] = useState(0);
  const query = useCommunity(useCallback(async()=>{
    const [details,votes,matches] = await Promise.all([
      result(supabase.from('cine_rooms').select('guest').eq('id',room.id).single()),
      result(supabase.from('cine_votes').select('film,liked').eq('room',room.id).eq('voter',uid)),
      result(supabase.rpc('cine_matches',{invite:room.id})),
    ]);
    return {joined:!!details.guest,votes:Object.fromEntries(votes.map(v=>[v.film,v.liked])),matches};
  },[room.id,uid]),3000);
  const queue = pendingFilms(films,{...query.data?.votes,...local});
  async function vote(film, liked) {
    setPending(n=>n+1);
    setLocal(prev=>({...prev,[film]:liked}));
    try {
      const {error}=await supabase.from('cine_votes').insert({room:room.id,film,liked});
      if(error && error.code!=='23505') throw error;
      setFailed(prev=>prev.filter(id=>id!==film));
      await query.refresh();
    } catch {
      setFailed(prev=>[...new Set([...prev,film])]);
    } finally { setPending(n=>n-1); }
  }
  return <>
    <Notice query={query}/>
    {query.data && <>
      {!query.data.joined && <div className="cine-panel my-4">
        <p className="mb-3">Send this invitation privately. The first signed-in friend to join takes the second seat. The room expires after 24 hours.</p>
        <Share path={'/match/'+room.id}/>
      </div>}
      {failed.length>0 && <button disabled={!!pending} className="cine-pill" onClick={()=>failed.forEach(id=>vote(id,local[id]))}>Retry {failed.length} unsaved votes</button>}
      {queue.length ? <Round queue={queue} label="Your round" onSwipe={(movie,direction)=>vote(movie.id,direction===1)}/> :
        <p className="mt-5">{pending || failed.length ? 'Waiting for your votes to save.' : 'Round complete. Mutual picks update automatically while this page is open.'}</p>}
      {query.data.matches.length>0&&<p role="status" className="text-primary font-bold">You both liked {query.data.matches.length}!</p>}
      <Results films={films.filter(m=>query.data.matches.includes(m.id))}/>
      <button className="cine-pill my-6" disabled={!!pending} onClick={async()=>{
        if (window.confirm('End the room and remove votes for both players?')) {
          try {await result(supabase.from('cine_rooms').delete().eq('id',room.id));navigate('/match',{replace:true});}
          catch {await query.refresh();}
        }
      }}>End room for both</button>
    </>}
  </>;
}

function Invite({id,uid}) {
  const [accepted,setAccepted]=useState(false);
  const query=useCommunity(useCallback(async()=>{
    if (accepted) await result(supabase.rpc('cine_join',{invite:id}));
    const room=await result(supabase.from('cine_rooms').select('*').eq('id',id).maybeSingle());
    if (!room) return {room:null};
    const films=await Promise.all(room.films.map(async film=>{
      const response=await fetch('https://api.themoviedb.org/3/movie/'+film+'?api_key='+import.meta.env.VITE_TMDB_API_KEY);
      if(!response.ok) throw Error();
      const movie=await response.json();
      if(movie.adult) throw Error();
      return {...movie, genre_ids:movie.genres.map(g=>g.id)};
    }));
    return {room,films};
  },[accepted,id]));
  return <>
    <Notice query={query}/>
    {query.data?.room ? <OnlineRound uid={uid} {...query.data}/> : query.data &&
      (accepted ? <p>This room is full, expired or unavailable.</p> :
        <button className="cine-pill primary my-6" onClick={()=>setAccepted(true)}>Join private match</button>)}
  </>;
}

export default function Match() {
  const {id}=useParams();
  const uid=useAuth().session?.user.id;
  const navigate=useNavigate();
  const [films,setFilms]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function start(online) {
    setBusy(true);
    setError('');
    try {
      const list=(await fetchTrendingMovies()).filter(m=>m.poster_path && !m.adult);
      if (!list.length) throw Error();
      const offset=Math.floor(Math.random()*list.length);
      const round=[...list.slice(offset),...list.slice(0,offset)].slice(0,10);
      if (!online) setFilms(round);
      else {
        const room=await result(supabase.from('cine_rooms').insert({films:round.map(m=>m.id)}).select('id').single());
        navigate('/match/'+room.id);
      }
      track('match');
    } catch(e) { setError(online?explain(e):'Could not load films. Try again.'); }
    finally { setBusy(false); }
  }
  return <main className="max-w-3xl mx-auto px-4 py-8 overflow-hidden">
    <h1 className="text-4xl font-black tracking-tight">Movie <span className="text-primary">Match</span></h1>
    {id ? !matchId(id) ? <p>Invalid invitation</p> : uid ? <Invite key={id+uid} uid={uid} id={id}/> :
      <Link className="cine-pill my-6" to={'/login?match='+id}>Sign in to join</Link>
      : films ? <LocalRound films={films} reset={()=>setFilms(null)}/> :
      <>
      <Link className="cine-stage" to="/night"><span><small>GROUP MOVIE NIGHT</small><strong>Choose a film with friends</strong></span><b>Vote &rarr;</b></Link>
      <TasteMatches key={uid || 'guest'} uid={uid}/>
      <div className="cine-panel mt-6">
        <h2 className="text-2xl font-bold">Watch Together</h2>
        <p className="text-on-surface-variant my-5">Swipe through the same ten films independently. Only movies you both like appear on the shortlist. Your watchlists stay unchanged.</p>
        <div className="flex flex-wrap gap-3">
          <button className="cine-pill primary" disabled={busy} onClick={()=>start(false)}>Pass one phone</button>
          {uid ? <button className="cine-pill" disabled={busy} onClick={()=>start(true)}>Invite a friend</button> : <Link className="cine-pill" to="/login">Sign in to play remotely</Link>}
        </div>
        {busy && <p role="status">Preparing the deck…</p>}
        {error && <p role="alert" className="text-primary mt-4">{error}</p>}
      </div></>}
  </main>;
}
