import { useCallback, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { Notice, Picks, Share } from '../components/CommunityUI';
import { Preferences } from '../components/Publishing';
import { result, useCommunity } from '../lib/community';
import { supabase } from '../lib/supabase';

function Discussion({club,uid}) {
  const query = useCommunity(useCallback(()=>result(supabase.from('cine_posts')
    .select('*,cine_people(handle)').eq('club',club.id).order('created_at',{ascending:false}).limit(50)),[club.id]),12000);
  return <section className="mt-5">
    <Notice query={query}/>
    <form className="grid gap-2" onSubmit={async e=>{
      e.preventDefault();
      const form = e.currentTarget;
      const body = form.elements.body.value.trim();
      if (body && await query.run(()=>result(supabase.from('cine_posts').insert({body,club:club.id})))) form.reset();
    }}>
      <textarea name="body" className="cine-input" placeholder="Start a conversation with members…" aria-label="Club message" required maxLength={800}/>
      <button disabled={query.busy} className="cine-pill primary">Post to club</button>
    </form>
    {query.data?.length === 0 && <p className="mt-4">Be the first to post.</p>}
    {query.data?.map(post=><article className="pt-4 mt-4 border-t border-white/10" key={post.id}>
      <Link className="text-primary" to={'/u/'+post.cine_people.handle}>@{post.cine_people.handle}</Link>
      <small className="text-on-surface-variant mx-3">{new Date(post.created_at).toLocaleString()}</small>
      {post.author===uid && <button disabled={query.busy} onClick={()=>query.run(()=>result(supabase.from('cine_posts').delete().eq('id',post.id)))}>Remove</button>}
      <p className="whitespace-pre-wrap break-words mt-2">{post.body}</p>
    </article>)}
  </section>;
}

function Clubs({uid}) {
  const [active,setActive] = useState(null);
  const query = useCommunity(useCallback(async()=>{
    const [clubs,person,memberships] = await Promise.all([
      result(supabase.from('cine_clubs').select('*').order('name')),
      uid && result(supabase.from('cine_people').select('handle').eq('id',uid).maybeSingle()),
      uid ? result(supabase.from('cine_members').select('club').eq('member',uid)) : [],
    ]);
    return {clubs,person,memberships};
  },[uid]));
  const {clubs=[],person,memberships=[]} = query.data || {};
  return <>
    <Notice query={query}/>
    {query.data && !person && <Link className="cine-pill primary mb-5" to={uid?'/profile':'/login'}>{uid?'Create a public profile':'Sign in'} to join and post</Link>}
    {person && <details className="cine-panel mb-5"><summary className="cursor-pointer font-bold">Create a film club</summary>
      <form className="mt-4 grid gap-3" onSubmit={async e=>{
        e.preventDefault();
        const form=e.currentTarget;
        const fields=Object.fromEntries(new FormData(form));
        if (await query.run(async()=>{
          const row = await result(supabase.from('cine_clubs').insert(fields).select('id').single());
          await result(supabase.from('cine_members').insert({club:row.id}));
          setActive(row.id);
        })) {form.reset();form.parentElement.open=false;}
      }}>
        <input className="cine-input" name="name" placeholder="Public club name" aria-label="Club name" required minLength={3} maxLength={50}/>
        <input className="cine-input" name="description" placeholder="What do you watch?" aria-label="Club description" required maxLength={240}/>
        <button disabled={query.busy} className="cine-pill primary">Create &amp; join</button>
      </form>
    </details>}
    <div className="grid sm:grid-cols-2 gap-4">
      {clubs.map(club=>{
        const joined=memberships.some(m=>m.club===club.id);
        const open=joined && active===club.id;
        return <article className={'cine-panel '+(open?'sm:col-span-2 row-start-1':'')} key={club.id}>
          <span className="material-symbols-outlined text-primary">forum</span>
          <h2 className="text-2xl font-bold mt-4 break-words">{club.name}</h2>
          <p className="text-on-surface-variant mt-1 mb-5 break-words">{club.description}</p>
          {person && <div className="flex gap-2">
            {joined && <button className="cine-pill primary" onClick={()=>setActive(open?null:club.id)}>{open?'Hide discussion':'Discussion'}</button>}
            <button className="cine-pill" disabled={query.busy} onClick={async()=>{
              if(await query.run(()=>result(joined
                ? supabase.from('cine_members').delete().eq('member',uid).eq('club',club.id)
                : supabase.from('cine_members').insert({club:club.id})))) setActive(joined?null:club.id);
            }}>{joined?'Leave':'Join club'}</button>
          </div>}
          {open && <Discussion club={club} uid={uid}/>}
        </article>;
      })}
    </div>
  </>;
}

function People({uid}) {
  const [term,setTerm]=useState('');
  const query=useCommunity(useCallback(async()=>{
    const people=await result(supabase.from('cine_people').select('handle,bio').ilike('handle','%'+term+'%').order('handle').limit(40));
    return {people};
  },[term]));
  return <>
    <form className="flex gap-3 items-end mb-6" onSubmit={e=>{e.preventDefault();setTerm(e.currentTarget.elements.term.value.trim());}}>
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
    const [items,friends]=await Promise.all([
      result(supabase.from('cine_picks').select('*,cine_people(handle)').in('author',ids).order('created_at',{ascending:false}).limit(60)),
      result(supabase.from('cine_people').select('handle').in('id',ids))
    ]);
    return {items,friends};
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
      <h1 className="text-4xl font-bold break-words">@{person.handle}</h1>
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
  const tab=params.get('tab');
  return <main className="max-w-4xl mx-auto px-4 py-10" key={uid||'guest'}>
    {handle ? <PublicProfile handle={handle} uid={uid}/> : <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-black">Film clubs</h1><Link className="cine-pill primary" to="/match">Movie Match ↗</Link>
      </div>
      <nav className="flex gap-3 my-6 flex-wrap">
        {['clubs','people','following'].map(t=><Link key={t} to={'/clubs?tab='+t} className={'cine-pill capitalize '+((tab||'clubs')===t?'primary':'')}>{t}</Link>)}
      </nav>
      {tab==='people'?<People uid={uid}/>:tab==='following'?(uid?<Following uid={uid}/>:<Link className="text-primary" to="/login">Sign in to follow friends</Link>):<Clubs uid={uid}/>}
      <Preferences/>
    </>}
  </main>;
}
