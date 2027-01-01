import { memberScore } from '../lib/ratings';
import { useState } from 'react';
import { Link } from 'react-router-dom';

export function Notice({query}) {
  if (query.error) return <div role="alert" className="text-sm text-primary py-3">{query.error} <button className="underline" onClick={query.refresh}>Refresh</button></div>;
  return !query.data && <div className="cine-skeleton h-20 rounded-xl" role="status" aria-label="Loading community" />;
}

export function Share({path}) {
  const [message,setMessage] = useState('');
  const url = new URL(path, window.location.hostname === 'localhost' && !window.location.port
    ? 'https://cine-swipe-app.vercel.app' : window.location.origin).href;
  return <div className="flex items-center flex-wrap gap-2">
    <button className="cine-pill" onClick={async()=>{
      try { await navigator.clipboard.writeText(url); setMessage('Copied'); }
      catch {setMessage(url);}
    }}>Copy link</button>
    {message && <span className="break-all text-sm text-primary" role="status">{message}</span>}
  </div>;
}

export function Picks({items}) {
  return <div className="grid sm:grid-cols-2 gap-3 mt-4">{items.map(item=>
    <article className="cine-panel" key={(item.kind||'pick')+item.author+'-'+item.movie_id}>
      {item.kind && <small>{item.kind} &middot; </small>}{item.cine_people && <Link to={'/u/'+item.cine_people.handle} className="text-primary text-xs">@{item.cine_people.handle}</Link>}
      <Link className="block font-headline font-bold text-lg hover:text-primary" to={'/movie/'+item.movie_id}>{item.title} ↗</Link>
      {item.rating && <p className="text-primary">★ {memberScore(item)}/10</p>}
      {item.body && <p className="break-words mt-2">{item.body}</p>}
    </article>)}</div>;
}
