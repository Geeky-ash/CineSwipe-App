import { useCallback, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { Notice, Picks, Share } from '../components/CommunityUI';
import { Preferences } from '../components/Publishing';
import { result, useCommunity } from '../lib/community';
import { supabase } from '../lib/supabase';

import ClubDirectory from '../components/ClubDirectory';

function People({uid}) {
  const [term,setTerm]=useState('');
  const query=useCommunity(useCallback(async()=>{
    const people=await result(supabase.from('cine_people').select('handle,bio').ilike('handle','%'+term.replace(/([%_\\])/g,'\\$1')+'%').order('handle').limit(40));
    return {people};
  },[term]));
  return <>
    <form className="flex gap-3 items-end mb-6" onSubmit={e=>{e.preventDefault();setTerm(e.currentTarget.elements.term.value.trim().replace(/^@/,'').toLowerCase());}}>
      <input className="cine-input" name="term" placeholder="Search public handles" aria-label="Public handle" maxLength={24} />
      <button className="cine-pill">Search</button>
    </form>
    <Notice query={query}/>
    {query.data?.people.length===0 && <p>No matching profiles yet.</p>}
    {query.data?.people.map(p=><Link className="cine-panel block mb-3 break-words" key={p.handle} to={'/u/'+p.handle}>
      <strong className="text-primary">@{p.handle}</strong><p>{p.bio}</p>
    </Link>)}
    <Link className="cine-pill mt-4" to={uid?'/profile':'/login'}>Set up your public profile</Link>
  </>;
}

function Following({uid}) {
  const query=useCommunity(useCallback(async()=>{
    const ids=(await result(supabase.from('cine_follows').select('target').eq('follower',uid))).map(f=>f.target);
    if (!ids.length) return {items:[],friends:[]};
    const [items,reviews,friends]=await Promise.all([
      result(supabase.from('cine_picks').select('*,cine_people(handle)').in('author',ids).order('created_at',{ascending:false}).limit(60)),
      result(supabase.from('cine_reviews').select('*,cine_people(handle)').in('author',ids).order('created_at',{ascending:false}).limit(60)),
      result(supabase.from('cine_people').select('handle').in('id',ids))
    ]);
    return {items:[...items,...reviews.map(r=>({...r,kind:'Review'}))].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)),friends};
  },[uid]));
  return <>
    <Notice query={query}/>
    <div className="flex flex-wrap gap-2">{query.data?.friends.map(p=><Link className="cine-pill" key={p.handle} to={'/u/'+p.handle}>@{p.handle}</Link>)}</div>
    {query.data?.items.length===0 && <p className="py-5">Follow people to see their published picks here.</p>}
    {query.data && <Picks items={query.data.items}/>}
  </>;
}

function PublicProfile({handle,uid}) {
  const query=useCommunity(useCallback(async()=>{
    const person=await result(supabase.from('cine_people').select('*').eq('handle',handle).single());
    const [items,reviews,following]=await Promise.all([
      result(supabase.from('cine_picks').select('*').eq('author',person.id).order('created_at',{ascending:false})),
      result(supabase.from('cine_reviews').select('*').eq('author',person.id).order('created_at',{ascending:false})),
      uid && result(supabase.from('cine_follows').select('target').eq('target',person.id).eq('follower',uid).maybeSingle()),
    ]);
    return {person,items,reviews,following};
  },[uid,handle]));
  const {person,items,reviews,following}=query.data||{};
  return <>
    <Notice query={query}/>
    {person && <>
      <h1 className="community-title break-words">@{person.handle}</h1>
      <p className="mt-2 mb-5 break-words">{person.bio}</p>
      <div className="flex gap-3 flex-wrap">
        <Share path={'/u/'+handle}/>
        {!uid ? <Link className="cine-pill" to="/login">Sign in to follow</Link> : uid!==person.id && <button disabled={query.busy} className="cine-pill primary" onClick={()=>query.run(()=>result(following
          ? supabase.from('cine_follows').delete().eq('target',person.id).eq('follower',uid)
          : supabase.from('cine_follows').insert({target:person.id})))}>{following?'Unfollow':'Follow'}</button>}
      </div>
      <h2 className="text-xl font-bold mt-8">Shared watchlist · {items.length}</h2><Picks items={items}/>
      <h2 className="text-xl font-bold mt-8">Reviews · {reviews.length}</h2><Picks items={reviews}/>
    </>}
  </>;
}

export default function Community() {
  const uid=useAuth().session?.user.id;
  const {handle}=useParams();
  const [params]=useSearchParams();
  const tab=['people','following'].includes(params.get('tab'))?params.get('tab'):'clubs';
  return <main className="community-page max-w-5xl mx-auto" key={uid||'guest'}>
    {handle ? <PublicProfile key={handle} handle={handle} uid={uid}/> : <>
      <div className="community-heading">
        <h1 className="community-title">Film clubs</h1><Link className="community-match cine-pill" to="/match">Movie Match ↗</Link>
      </div>
      <nav aria-label="Community" className="community-tabs">
        {['clubs','people','following'].map(t=><Link aria-current={t===tab?'page':undefined} key={t} to={'/clubs?tab='+t} className='community-tab capitalize'>{t}</Link>)}
      </nav>
      {tab==='people'?<People uid={uid}/>:tab==='following'?(uid?<Following uid={uid}/>:<Link className="text-primary" to="/login">Sign in to follow friends</Link>):<ClubDirectory uid={uid}/>}
      <details className="community-preferences text-sm"><summary className="cursor-pointer">Preferences</summary><Preferences/></details>
    </>}
  </main>;
}
