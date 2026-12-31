import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useCommunity, result } from '../lib/community';
import { Notice, Share } from './CommunityUI';
import { readSetting, remember } from '../lib/discovery';

export function Preferences() {
  return <div className="flex flex-col gap-3 text-sm text-on-surface-variant my-4">
    <label><input type="checkbox" defaultChecked={readSetting('cine.haptics',true)} onChange={e=>remember('cine.haptics',e.target.checked)} /> Haptic feedback on supported devices</label>
    <label><input type="checkbox" defaultChecked={readSetting('cine.metrics',false)} onChange={e=>remember('cine.metrics',e.target.checked)} /> Share anonymous usage and error counts</label>
  </div>;
}

export function Publishing({movies,user,onDelete}) {
  const query = useCommunity(useCallback(async()=>{
    const [person,picks] = await Promise.all([
      result(supabase.from('cine_people').select('*').eq('id',user.id).maybeSingle()),
      result(supabase.from('cine_picks').select('*').eq('author',user.id)),
    ]);
    return {person,picks};
  },[user.id]));
  const {person,picks=[]} = query.data || {};
  const [confirm,setConfirm] = useState(false);
  const choices = [...picks,...movies.filter(m=>!picks.some(p=>p.movie_id===m.movie_id))];
  return <section className="cine-panel mb-6">

    <details open>
      <summary className="font-bold cursor-pointer text-primary">Public profile &amp; shared watchlist</summary>
      <p className="text-sm text-on-surface-variant my-4">Your library stays private. Your handle, bio, reviews and individually published picks are public. A shared pick stays public until you unpublish it here.</p>
      <Notice query={query}/>
      {query.data && <form className="grid gap-3" key={person?.handle || 'new'} onSubmit={e=>{
        e.preventDefault();
        const form = Object.fromEntries(new FormData(e.currentTarget));
        query.run(()=>result(supabase.from('cine_people').upsert({...form,id:user.id})));
      }}>
        <label>Public handle<input className="cine-input" name="handle" required pattern="[a-z0-9_]{3,24}" placeholder="3–24 lowercase letters, numbers or _" defaultValue={person?.handle}/></label>
        <label>Bio<input className="cine-input" name="bio" maxLength={180} defaultValue={person?.bio}/></label>
        <button className="cine-pill primary" disabled={query.busy}>{person?'Update public profile':'Publish profile'}</button>
      </form>}
      {person && <>
        <div className="flex flex-wrap gap-4 items-center my-4"><Link to={'/u/'+person.handle}>@{person.handle} ↗</Link><Share path={'/u/'+person.handle}/></div>
        {choices.map(m=>{
          const shared = picks.some(p=>p.movie_id===m.movie_id);
          return <div key={m.movie_id} className="flex items-center justify-between gap-3 py-2">
            {m.title}<button className="cine-pill" disabled={query.busy} onClick={()=>query.run(()=>result(shared
              ? supabase.from('cine_picks').delete().eq('author',user.id).eq('movie_id',m.movie_id)
              : supabase.from('cine_picks').insert({movie_id:m.movie_id,title:m.title})))}>
              {shared?'Unpublish':'Publish pick'}</button>
          </div>;
        })}
        <button className="text-error mt-4" onClick={()=>setConfirm(!confirm)}>{confirm?'Cancel':'Remove public profile'}</button>
        {confirm && <div className="mt-3">This deletes your published picks, reviews, posts and memberships. Clubs and other members’ posts will remain.
          <button className="cine-pill" disabled={query.busy} onClick={async()=>{if(await query.run(()=>result(supabase.from('cine_people').delete().eq('id',user.id)))) {setConfirm(false);onDelete?.();}}}>Confirm deletion</button></div>}
      </>}
    </details>
  </section>;
}
