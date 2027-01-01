import {useCallback,useState,useRef,useEffect} from 'react';
import {Notice} from './CommunityUI';
import {supabase} from '../lib/supabase';
import {useCommunity,result} from '../lib/community';
import {feedback} from '../lib/discovery';

export default function Chat({person,refresh}){
  const [text,set]=useState('');
  const [open,toggle]=useState(false);
  const call=useCallback((action,body='')=>result(supabase.rpc('cine_chat',{action,person,body})),[person]);
  const query=useCommunity(useCallback(()=>open?call('read'):[],[open,call]),open?5000:0);
  const {run,busy,error,data}=query;
  const log=useRef(null);
  const last=data?.at(-1)?.id;
  useEffect(()=>{
    if(last&&log.current) log.current.scrollTop=log.current.scrollHeight;
  },[last]);
  async function remove(report){
    const reason=report?prompt('Why are you reporting this match? Up to 500 characters. Reports include recent messages.'):'';
    if(report?!reason?.trim():!confirm('Block this person from matching and messaging you?'))return;
    if(await run(()=>call(report?'report':'block',reason.slice(0,500)))) refresh();
  }
  return <div className="mb-3 space-y-3">
    <button className="cine-pill primary" onClick={()=>toggle(!open)}>{open?'Close chat':'Message'}</button>
    <button className="cine-pill mx-2" disabled={busy} onClick={()=>remove(false)}>Block</button>
    <button disabled={busy} onClick={()=>remove(true)}>Report &amp; block</button>
    <Notice query={query}/>
    {open&&!error&&<form className="space-y-2" onSubmit={async e=>{
      e.preventDefault();
      if(text.trim()&&await run(()=>call('send',text.trim()))){set('');feedback();}
    }}>
      <div role="log" ref={log} className="max-h-60 overflow-auto">{data?.map(m=><p className={'p-2 break-words '+(m.mine?'text-right text-primary':'')} key={m.id}>{m.message}</p>)}</div>
      <input className="cine-input" aria-label="Private message" placeholder="Suggest a movie…" maxLength={500} disabled={busy} value={text} onChange={e=>set(e.target.value)}/>
      <button className="cine-pill" disabled={busy||!text.trim()}>Send</button>
    </form>}
  </div>;
}
