import { journal } from '../lib/tasteJournal';
import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { supabase } from '../lib/supabase';
import { result, useCommunity } from '../lib/community';
import { criticFor, externalReviews, memberScore, ratingFields, scoreLabel } from '../lib/ratings';
import { Notice } from './CommunityUI';

function Critics({movie}) {
  const review = criticFor(movie.imdb_id);
  const link = externalReviews(movie);
  return <section className="cine-panel mb-6">
    <h2 className="text-xl font-bold">Critics’ reviews</h2>
    {review && <article className="my-4 border-l-2 border-primary pl-4">
      <p className="font-bold">{review.critic} <span className="font-normal text-sm text-on-surface-variant"> · {review.outlet}</span></p>
      <p className="my-3 leading-relaxed">{review.summary}</p>
      <a className="text-sm text-primary font-bold" href={review.url} rel="noopener noreferrer" target="_blank">Read original review ↗</a>
    </article>}
    <a className="inline-block mt-3 text-sm underline underline-offset-4" href={link} rel="noopener noreferrer" target="_blank">
      {link.startsWith('https://www.imdb.com/') ? 'Browse external reviews on IMDb' : 'Search Rotten Tomatoes for this film'} ↗
    </a>
  </section>;
}

export function AudienceScore({movie}) {
  const label = scoreLabel(movie.vote_average,movie.vote_count);
  return <a className="inline-flex gap-3 items-center rounded-2xl bg-white/5 border border-white/10 py-3 px-4 mb-5"
    href={'https://www.themoviedb.org/movie/'+movie.id} target="_blank" rel="noopener noreferrer">
    {label && <span className="text-3xl font-black text-primary">{label}<small className="text-sm text-white/70">/10</small></span>}
    <span className="text-sm">TMDB audience ↗<br/><span className="text-on-surface-variant">
      {label ? movie.vote_count.toLocaleString()+(movie.vote_count===1?' vote':' votes') : 'Not yet rated'}
    </span></span>
  </a>;
}

function ReviewEditor({query,movie,uid,person,mine}) {
  const [rating,setRating] = useState(mine ? memberScore(mine) : null);
  const [body,setBody] = useState(mine?.body || '');
  const [saved,setSaved] = useState(false);
  async function publish(event) {
    event.preventDefault();
    if (!rating) return;
    const data = {author:uid, movie_id:movie.id, title:movie.title, ...ratingFields(rating), body:body.trim()};
    const ok=await query.run(()=>result(supabase.from('cine_reviews').upsert(data,{onConflict:'author,movie_id'}).select('author').single()));
    if(ok) journal(uid,movie,rating);
    setSaved(ok);
  }
  return <form onSubmit={publish} className="grid gap-4 mt-5" onChange={()=>setSaved(false)}>
    <fieldset disabled={query.busy}>
      <legend className="font-semibold mb-3">How good was {movie.title}?</legend>
      <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
        {Array.from({length:10},(_,i)=>i+1).map(n=><label key={n} className="cursor-pointer">
          <input type="radio" name="score" value={n} checked={rating===n} onChange={()=>setRating(n)} className="sr-only peer" required/>
          <span className="flex justify-center items-center h-11 rounded-xl font-bold bg-white/10 peer-checked:bg-primary peer-checked:text-black peer-focus-visible:ring-2 ring-white">{n}</span>
        </label>)}
      </div>
      <div className="flex justify-between mt-2 text-xs text-on-surface-variant"><span>1 · Poor</span><span>10 · Excellent</span></div>
    </fieldset>
    <label>Your public review <small>(optional)</small>
      <textarea className="cine-input min-h-28" maxLength={1200} disabled={query.busy} value={body}
        onChange={event=>setBody(event.target.value)} placeholder="What stayed with you after the credits?"/>
    </label>
    <div className="flex gap-3 flex-wrap items-center">
      <button className="cine-pill primary" disabled={query.busy || !rating}>{mine?'Update':'Publish'} as @{person.handle}</button>
      {mine && <button type="button" className="cine-pill" disabled={query.busy} onClick={async()=>{
        if (!window.confirm('Remove your rating and review?')) return;
        if (await query.run(()=>result(supabase.from('cine_reviews').delete().eq('author',uid).eq('movie_id',movie.id).select('author').single()))) {
          journal(uid,movie,null); setRating(null); setBody(''); setSaved(false);
        }
      }}>Remove</button>}
      <small className="ml-auto">{body.length}/1200</small>
    </div>
    {saved && !query.error && <p role="status">Your rating is published.</p>}
  </form>;
}

function MemberReviews({movie,uid}) {
  const [limit,setLimit] = useState(10);
  const query = useCommunity(useCallback(async()=>{
    const [person,items,mine,summary] = await Promise.all([
      uid && result(supabase.from('cine_people').select('handle').eq('id',uid).maybeSingle()),
      result(supabase.from('cine_reviews').select('*,cine_people(handle)').eq('movie_id',movie.id)
        .neq('body','').order('created_at',{ascending:false}).order('author').limit(limit+1)),
      uid && result(supabase.from('cine_reviews').select('*').eq('movie_id',movie.id).eq('author',uid).maybeSingle()),
      result(supabase.rpc('cine_movie_score',{film:movie.id}).single()),
    ]);
    return {person,items,mine,summary};
  },[movie.id,uid,limit]));
  const {person,items=[],mine,summary} = query.data || {};
  const label = scoreLabel(summary?.average_score,summary?.votes);
  return <section className="cine-panel mb-8" id="reviews">
    <h2 className="font-bold text-xl">CineSwipe reviews</h2>
    <Notice query={query}/>
    {summary && <div aria-live="polite" className="mt-3 flex gap-3 items-center flex-wrap">
      {label ? <>
        <strong className="text-3xl text-primary">{label}<small className="text-sm text-white/70">/10</small></strong>
        <span>{summary.votes.toLocaleString()} member {summary.votes===1?'rating':'ratings'}</span>
      </> : <p className="text-on-surface-variant">No member ratings yet. Be the first to rate this film.</p>}
    </div>}
    {query.data && (!uid ? <Link className="cine-pill primary mt-4" to={'/login?movie='+movie.id}>Sign in to rate and review</Link>
      : person ? <ReviewEditor {...{query,movie,uid,person,mine}}/> :
      <form className="grid gap-3 mt-4" onSubmit={event=>{
        event.preventDefault();
        const handle = event.currentTarget.elements.handle.value;
        query.run(()=>result(supabase.from('cine_people').insert({handle})));
      }}>
        <label>Choose a public handle to rate and review
          <input className="cine-input" name="handle" autoCapitalize="none" required pattern="[a-z0-9_]{3,24}" maxLength={24} placeholder="3–24 lowercase letters, numbers or _"/>
        </label>
        <button className="cine-pill primary justify-self-start" disabled={query.busy}>Publish handle</button>
      </form>)}
    {items.slice(0,limit).map(item=><article key={item.author} className="mt-5 border-t border-white/10 pt-4 break-words">
      <Link className="text-primary mr-4" to={'/u/'+item.cine_people.handle}>@{item.cine_people.handle}</Link>
      <strong>{memberScore(item)}/10</strong>
      <p className="mt-2 whitespace-pre-wrap">{item.body}</p>
    </article>)}
    {items.length>limit && <button className="cine-pill mt-4" disabled={query.busy} onClick={()=>setLimit(limit+10)}>More reviews</button>}
  </section>;
}

export function Reviews({movie}) {
  const uid = useAuth().session?.user.id;
  return <>
    <Critics movie={movie}/>
    <MemberReviews key={uid || 'guest'} movie={movie} uid={uid}/>
  </>;
}
