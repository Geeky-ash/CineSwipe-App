import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { result, useCommunity } from '../lib/community';
import { supabase } from '../lib/supabase';
import { Notice } from './CommunityUI';

const pageSize = 25;

function Composer({initial='',save,busy,cancel}) {
  const [body,setBody] = useState(initial);
  return <form className="my-4" onSubmit={async e=>{
    e.preventDefault();
    if (body.trim() && await save(body.trim())) setBody('');
  }}>
    <textarea className="cine-input" maxLength={800} required disabled={busy}
      aria-label={cancel?'Edit message':'Club message'} placeholder="What did you watch? Mark spoilers before discussing the ending."
      value={body} onChange={e=>setBody(e.target.value)}/>
    <div className="club-actions mt-2">
      <small className="mr-auto">{body.length}/800</small>
      {cancel && <button type="button" disabled={busy} onClick={cancel}>Cancel</button>}
      <button className="cine-pill primary" disabled={busy || !body.trim() || body.trim()===initial}>
        {cancel?'Save changes':'Post to club'}
      </button>
    </div>
  </form>;
}

function Message({post,uid,moderator,query}) {
  const [editing,setEditing] = useState(false);
  const [reported,setReported] = useState(false);
  const own = uid===post.author;
  async function report() {
    if (!window.confirm('Flag this post for review by the site administrator?')) return;
    await query.run(async()=>{
      const {error} = await supabase.from('cine_reports').insert({post:post.id});
      if (error && error.code!=='23505') throw error;
      setReported(true);
    });
  }
  async function edit(body) {
    const ok = await query.run(()=>result(supabase.from('cine_posts').update({body})
      .eq('id',post.id).eq('author',uid).select('id').single()));
    if (ok) setEditing(false);
    return ok;
  }
  return <article className="border-t border-white/10 py-4">
    <div className="club-actions">
      {post.cine_people && <Link className="text-primary font-bold" to={'/u/'+post.cine_people.handle}>@{post.cine_people.handle}</Link>}
      <time dateTime={post.created_at}>{new Date(post.created_at).toLocaleString()}</time>
    </div>
    {editing ? <Composer initial={post.body} save={edit} busy={query.busy} cancel={()=>setEditing(false)}/> : <>
      <p className="whitespace-pre-wrap my-2">{post.body}</p>
      <div className="flex flex-wrap text-sm text-on-surface-variant">
        {own ? <button disabled={query.busy} onClick={()=>setEditing(true)}>Edit</button> :
          <button disabled={query.busy || reported} onClick={report}>{reported?'Reported':'Report'}</button>}
        {(own || moderator) && <button disabled={query.busy} onClick={()=>{
          if (window.confirm('Permanently remove this message?')) {
            query.run(()=>result(supabase.from('cine_posts').delete().eq('id',post.id).select('id').single()));
          }
        }}>{own?'Remove':'Remove as moderator'}</button>}
      </div>
    </>}
  </article>;
}

export default function Discussion({club,uid,refreshDirectory}) {
  const [pages,setPages] = useState([]);
  const cursor = pages.at(-1);
  const query = useCommunity(useCallback(async()=>{
    let request = supabase.from('cine_posts').select('id,body,author,created_at,cine_people(handle)')
      .eq('club',club.id).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(pageSize+1);
    if (cursor) request = request.or('created_at.lt.'+cursor.created_at+',and(created_at.eq.'+cursor.created_at+',id.lt.'+cursor.id+')');
    const rows = await result(request);
    if (!rows.length) {
      const member = await result(supabase.from('cine_members').select('club').eq('club',club.id).eq('member',uid).maybeSingle());
      if (!member) await refreshDirectory();
    }
    return {rows,cursor};
  },[club.id,cursor,uid,refreshDirectory]),cursor?0:15000);

  const rows = query.data?.cursor===cursor ? query.data?.rows : null;
  const visible = rows?.slice(0,pageSize);
  return <section className="club-discussion mt-6">
    <div className="club-actions">
      <h3 className="font-bold text-xl mr-auto">Discussion</h3>
      <button className="cine-pill" disabled={query.busy} onClick={()=>cursor?setPages([]):query.refresh()}>{cursor?'Latest posts':'Refresh'}</button>
    </div>
    {!cursor && <Composer busy={query.busy} save={body=>query.run(()=>result(
      supabase.from('cine_posts').insert({club:club.id,body})
    ))}/>}
    <Notice query={query}/>
    {!rows && query.data && !query.error && <p role="status">Loading posts…</p>}
    {visible?.length===0 && <p className="py-5">{cursor?'No older posts.':'No posts yet. Start a conversation about a film.'}</p>}
    {visible?.map(post=><Message key={post.id} post={post} uid={uid} moderator={club.author===uid} query={query}/>)}
    <div className="club-actions">
      {cursor && <button className="cine-pill" disabled={query.busy} onClick={()=>setPages(pages.slice(0,-1))}>Newer posts</button>}
      {rows?.length>pageSize && <button className="cine-pill" disabled={query.busy} onClick={()=>setPages([...pages,visible.at(-1)])}>Older posts</button>}
    </div>
  </section>;
}
