import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { supabase } from '../lib/supabase';
import { result, useCommunity } from '../lib/community';
import { Notice } from './CommunityUI';

export function Reviews({movie}) {
  const uid = useAuth().session?.user.id;
  const query = useCommunity(useCallback(async()=>{
    const [person,items,mine] = await Promise.all([
      uid && result(supabase.from('cine_people').select('handle').eq('id',uid).maybeSingle()),
      result(supabase.from('cine_reviews').select('*,cine_people(handle)').eq('movie_id',movie.id).order('created_at',{ascending:false}).limit(40)),
      uid && result(supabase.from('cine_reviews').select('*').eq('movie_id',movie.id).eq('author',uid).maybeSingle()),
    ]);
    return {person,items,mine};
  },[movie.id,uid]));
  const {person,items=[],mine} = query.data || {};
  return <section className="cine-panel mb-8">
    <h2 className="font-bold text-xl mb-4">CineSwipe reviews</h2>
    <Notice query={query}/>
    {person ? <form key={mine?.author || 'new'} className="grid gap-3" onSubmit={e=>{
      e.preventDefault();
      const fields = Object.fromEntries(new FormData(e.currentTarget));
      query.run(()=>result(supabase.from('cine_reviews').upsert({...fields,author:uid,movie_id:movie.id,title:movie.title})));
    }}>
      <label>Your rating
        <select className="cine-input" name="rating" defaultValue={mine?.rating || ''} required>
          <option value="">Select stars</option>
          {[5,4,3,2,1].map(i=><option key={i} value={i}>{'★'.repeat(i)}</option>)}
        </select>
      </label>
      <textarea className="cine-input" name="body" maxLength={1200} defaultValue={mine?.body} placeholder="Write a public review (optional)" aria-label="Public review" />
      <div className="flex gap-2"><button className="cine-pill primary" disabled={query.busy}>{mine?'Update':'Publish'} as @{person.handle}</button>
      {mine && <button type="button" className="cine-pill" disabled={query.busy} onClick={()=>query.run(()=>result(supabase.from('cine_reviews').delete().eq('author',uid).eq('movie_id',movie.id)))}>Remove</button>}</div>
    </form> : <Link className="text-primary" to={uid?'/profile':'/login'}>{uid?'Create a public profile':'Sign in'} to review this film</Link>}
    {items.map(item=><article key={item.author} className="mt-5 border-t border-white/10 pt-4 break-words">
      <Link className="text-primary mr-4" to={'/u/'+item.cine_people.handle}>@{item.cine_people.handle}</Link>★ {item.rating}/5
      <p className="mt-2">{item.body}</p>
    </article>)}
  </section>;
}
