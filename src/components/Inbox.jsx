import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {useAuth} from '../contexts/useAuth';
import {supabase} from '../lib/supabase';
import {readSetting,remember} from '../lib/discovery';

function Messages({uid}){
  const [notice,set]=useState(null);
  useEffect(()=>{
    let active=true;
    const key='last.message.'+uid;
    async function check(){
      if(!navigator.onLine||!readSetting('messages.'+uid,true))return;
      const {data,error}=await supabase.rpc('cine_inbox');
      const latest=data?.[0];
      if(!active||error||!latest||latest.id<=readSetting(key,0))return;
      remember(key,latest.id);
      set(latest);
      if(readSetting('notify.'+uid,false)&&window.Notification?.permission==='granted'){
        const reg=await navigator.serviceWorker?.getRegistration();
        if(reg&&active)await reg.showNotification('CineSwipe',{body:'New message from a match',tag:'cine-chat',icon:'/icon-192.png'});
      }
    }
    const tick=()=>check().catch(()=>{});
    tick();
    const timer=setInterval(tick,45000);
    window.addEventListener('focus',tick);
    return ()=>{active=false;clearInterval(timer);window.removeEventListener('focus',tick);};
  },[uid]);
  return notice&&<div className="fixed top-20 inset-x-4 mx-auto z-50 max-w-sm cine-panel flex justify-between" role="status">
    <Link to="/match?tab=matched" onClick={()=>set(null)}>New message from @{notice.handle}</Link>
    <button aria-label="Dismiss message alert" onClick={()=>set(null)}>×</button></div>;
}
export default function Inbox(){
  const {session}=useAuth();
  const [update,set]=useState(false);
  useEffect(()=>{
    const sw=navigator.serviceWorker;
    if(!sw?.controller)return;
    const changed=()=>set(true);
    sw.addEventListener('controllerchange',changed);
    return ()=>sw.removeEventListener('controllerchange',changed);
  },[]);
  return <>{session&&<Messages key={session.user.id} uid={session.user.id}/>}
    {update&&<button className="fixed top-16 z-50 cine-pill primary" onClick={()=>location.reload()}>Update ready · Reload</button>}</>;
}
