import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { clubFields, clubList } from '../lib/clubs';
import { result, useCommunity } from '../lib/community';
import { Notice, Share } from './CommunityUI';
import Discussion from './Discussion';
import './clubs.css';

const artwork = {
  'Comfort Films': ['weekend', '#f6ae80'],
  'Desi Cinema': ['local_movies', '#ff91ae'],
  'Horror Hounds': ['nightlight', '#bf9aff'],
  'Sci-Fi Seekers': ['rocket_launch', '#89cff9'],
};

function Badge({name}) {
  const [symbol,color] = artwork[name] || ['theaters','#86e1c9'];
  return <span aria-hidden="true" className="club-badge material-symbols-outlined" style={{color}}>{symbol}</span>;
}

function Onboard({uid,id,query}) {
  if (!uid) return <Link to={'/login?club='+(id || 'all')} className="cine-pill primary">Sign in to join</Link>;
  return <form className="cine-panel my-4" onSubmit={e=>{
    e.preventDefault();
    const handle = e.currentTarget.elements.handle.value;
    query.run(()=>result(supabase.from('cine_people').insert({handle})));
  }}>
    <h2 className="font-bold text-lg">Choose a public handle to join clubs</h2>
    <p id="handle-help" className="text-sm text-on-surface-variant my-2">Use 3–24 lowercase letters, numbers or underscores. Your saved films stay private.</p>
    <div className="club-actions">
      <input name="handle" className="cine-input" aria-label="Public handle" aria-describedby="handle-help"
        required pattern="[a-z0-9_]{3,24}" maxLength={24} autoCapitalize="none" placeholder="your_handle"/>
      <button className="cine-pill primary" disabled={query.busy}>Publish handle</button>
    </div>
  </form>;
}

function CreateClub({query,open}) {
  const [invalid,setInvalid] = useState(false);
  return <details className="cine-panel my-4">
    <summary className="cursor-pointer font-bold">Create a film club</summary>
    <form className="grid gap-3 pt-4" onSubmit={async e=>{
      e.preventDefault();
      const fields = e.currentTarget.elements;
      const input = clubFields(fields.title.value, fields.about.value);
      setInvalid(!input);
      if (!input) return;
      let id;
      if (await query.run(async()=>{ id = await result(supabase.rpc('cine_create_club', input)); })) open(id);
    }}>
      <label>Club name<input className="cine-input" name="title" required minLength={3} maxLength={50}/></label>
      <label>Public description<textarea className="cine-input" name="about" maxLength={240} required placeholder="Which films bring you together?"/></label>
      {invalid && <p role="alert">Add a name with at least three characters and a description.</p>}
      <button className="cine-pill primary" disabled={query.busy}>Create and join</button>
    </form>
  </details>;
}

// Request bounded pages so a server row limit cannot silently hide older clubs.
async function allRows(page) {
  const rows = [];
  for (;;) {
    const batch = await result(page().range(rows.length,rows.length+199));
    rows.push(...batch);
    if (batch.length < 200) return rows;
  }
}

export default function ClubDirectory({uid}) {
  const [params,setParams] = useSearchParams();
  const id = params.get('club');
  const [term,setTerm] = useState('');
  const [mine,setMine] = useState(false);
  const open = club => { setParams({club}); window.scrollTo(0,0); };
  const query = useCommunity(useCallback(async()=>{
    const [clubs,person,memberships,sizes] = await Promise.all([
      allRows(()=>supabase.from('cine_clubs').select('id,name,description,author').order('name')),
      uid && result(supabase.from('cine_people').select('handle').eq('id',uid).maybeSingle()),
      uid ? allRows(()=>supabase.from('cine_members').select('club').eq('member',uid).order('club')) : [],
      allRows(()=>supabase.rpc('cine_club_sizes').order('club')),
    ]);
    return {clubs,person,memberships,sizes};
  },[uid]));
  if (!query.data) return <Notice query={query}/>;
  const {clubs,person,memberships,sizes} = query.data;
  const list = clubList(clubs,memberships,sizes,id?'':term,!id && mine);
  const selected = list.find(c=>c.id===id);
  const back = <button className="text-primary font-bold py-3" onClick={()=>setParams({})}>← All clubs</button>;
  const onboard = !person && <Onboard uid={uid} id={id} query={query}/>;

  async function change(club) {
    if (club.joined && !window.confirm('Leave '+club.name+'? Your posts will remain visible to members.')) return;
    const ok = await query.run(async()=>{
      if (club.joined) return result(supabase.from('cine_members').delete().eq('member',uid).eq('club',club.id));
      const {error} = await supabase.from('cine_members').insert({club:club.id});
      if (error && error.code!=='23505') throw error;
    });
    if (ok && !id) open(club.id);
  }

  if (id) return <>
    {back}
    <Notice query={query}/>
    {!selected ? <p>That club is unavailable. Check the link or browse all clubs.</p> :
      <section className="cine-panel" key={id}>
        <div className="club-actions"><Badge name={selected.name}/><span>{selected.count} {selected.count===1?'member':'members'}</span></div>
        <h2 className="text-3xl font-bold mt-4">{selected.name}</h2>
        <p className="text-on-surface-variant mt-2 mb-5">{selected.description}</p>
        <div className="club-actions">
          <Share path={'/clubs?club='+id}/>
          {person && <button disabled={query.busy} className={'cine-pill '+(selected.joined?'':'primary')} onClick={()=>change(selected)}>
            {selected.joined?'Leave club':'Join club'}
          </button>}
        </div>
        {!selected.joined && <p className="my-4 text-sm">Only members can read and post in this discussion.</p>}
        {onboard}
        {selected.joined && <Discussion club={selected} uid={uid} refreshDirectory={query.refresh}/>}
      </section>}
  </>;

  return <>
    {person ? <CreateClub query={query} open={open}/> : uid && onboard}
    <div className="club-directory-toolbar club-actions">
      <input className="cine-input" type="search" placeholder="Search clubs or genres" aria-label="Search clubs" value={term} onChange={e=>setTerm(e.target.value)}/>
      {!uid && onboard}
      {person && <button aria-pressed={mine} className={'cine-pill '+(mine?'primary':'')} onClick={()=>setMine(!mine)}>My clubs · {memberships.length}</button>}
    </div>
    <Notice query={query}/>
    {!list.length && <div className="cine-panel" role="status">
      <p className="mb-3">{term?'No clubs match this search.':mine?'You haven’t joined a club yet.':'No clubs yet.'}</p>
      {(term || mine) && <button className="cine-pill" onClick={()=>{setTerm('');setMine(false);}}>Show all clubs</button>}
    </div>}
    <div className="club-directory-grid">
      {list.map(club=><article key={club.id} className="club-card">
        <Badge name={club.name}/>
        <div className="club-card-body">
          <div className="club-card-heading">
            <h2>{club.name}</h2>
            <span>{club.count} {club.count===1?'member':'members'}</span>
          </div>
          <p>{club.description}</p>
          <div className="club-card-actions">
            <button className="club-view" onClick={()=>open(club.id)}>{club.joined?'Open discussion':'View club'} <span aria-hidden="true">↗</span></button>
            {person && !club.joined && <button className="club-join" disabled={query.busy} onClick={()=>change(club)}>Join</button>}
            {club.joined && <span className="club-joined">Joined</span>}
          </div>
        </div>
      </article>)}
    </div>
  </>;
}
